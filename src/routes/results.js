const express = require('express');
const router = express.Router();
const resultsController = require('../controllers/resultsController');
const auth = require('../middleware/auth');

// Public/protected listing - requires auth
router.get('/approved', auth, resultsController.getApprovedResults);
router.get('/rejected', auth, resultsController.getRejectedResults);
router.get('/pending', auth, resultsController.getPendingResults);

module.exports = router;
