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
app.use(cors());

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

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
