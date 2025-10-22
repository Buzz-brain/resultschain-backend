const express = require('express');
const router = express.Router();
const resultsController = require('../controllers/resultsController');
const auth = require('../middleware/auth');

// Dashboard stats for authenticated user
router.get('/stats', auth, resultsController.getDashboardStats);

module.exports = router;
