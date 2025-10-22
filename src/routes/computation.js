const express = require('express');
const router = express.Router();
const computationController = require('../controllers/computationController');
const auth = require('../middleware/auth');
const rbac = require('../middleware/rbac');

// Compute GPA/CGPA (Course Adviser only)
router.post('/compute', auth, rbac(['ADVISER']), computationController.computeResults);
// Get computation result
router.get('/:computationId', auth, computationController.getComputation);
// Verify computation result
router.get('/verify/:computationId', auth, computationController.verifyComputation);
// Verify transaction ID
router.get('/verify/tx/:txId', auth, computationController.verifyTxId);
// Download computation PDF
router.get('/:computationId/download', auth, computationController.downloadComputationPdf);

module.exports = router;
