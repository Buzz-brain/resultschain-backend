const express = require('express');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const morgan = require('morgan');
const helmet = require('helmet');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const authMiddleware = require('./middleware/auth');
const userRoutes = require('./routes/user');
const ogrRoutes = require('./routes/ogr');
const computationRoutes = require('./routes/computation');
const resultsRoutes = require('./routes/results');
const dashboardRoutes = require('./routes/dashboard');

dotenv.config();

const app = express();
app.use(express.json());
app.use(morgan('dev'));
app.use(helmet());
// Configure CORS to allow an environment-configured list of origins (comma-separated)
const allowedOrigins = process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean) : [];
if (allowedOrigins.length) {
  app.use(cors({
    origin: function (origin, callback) {
      // allow requests with no origin (e.g. server-to-server or curl)
      if (!origin) return callback(null, true);
      if (allowedOrigins.indexOf(origin) !== -1) return callback(null, true);
      return callback(new Error('CORS policy: Origin not allowed'));
    }
  }));
} else {
  // default to permissive during development; lock down in production by setting ALLOWED_ORIGINS
  app.use(cors());
}

// If behind a proxy (Render), trust proxy headers for correct client IP/https detection
app.set('trust proxy', true);

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected'))
  .catch((err) => console.error('MongoDB connection error:', err));

// Auth routes
app.use('/api/auth', authRoutes);

// User routes
app.use('/api/users', userRoutes);

// OGR routes
app.use('/api/ogr', ogrRoutes);

// Dashboard routes
app.use('/api/dashboard', dashboardRoutes);

// Results routes (approved/rejected listings)
app.use('/api/results', resultsRoutes);

// Computation routes
app.use('/api/computation', computationRoutes);

// Protected test route
app.get('/api/protected', authMiddleware, (req, res) => {
  res.json({ message: 'Protected route', user: req.user });
});

// Health and readiness endpoints (useful for Render, load balancers, and CI)
app.get('/health', (req, res) => {
  res.json({ status: 'ok', environment: process.env.NODE_ENV || 'development' });
});

app.get('/ready', (req, res) => {
  // Simple readiness check - ensures MongoDB connection is established
  const state = mongoose.connection.readyState; // 1 = connected
  res.json({ ready: state === 1, mongoState: state });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server running on port ${PORT} (NODE_ENV=${process.env.NODE_ENV || 'development'})`));
