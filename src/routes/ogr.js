const express = require('express');
const router = express.Router();
const ogrController = require('../controllers/ogrController');
const auth = require('../middleware/auth');
const rbac = require('../middleware/rbac');
const multer = require('multer');

const upload = multer({ dest: 'uploads/' });

// Upload OGR PDF
router.post('/upload', auth, rbac(['LECTURER']), upload.single('file'), ogrController.uploadOgr);
// Get OGRs uploaded by the logged-in user
router.get('/mine', auth, ogrController.getOgrsByUploader);
// Get OGR summary
router.get('/:ogrId', auth, ogrController.getOgrSummary);
// Download OGR PDF
router.get('/:ogrId/download', auth, ogrController.downloadOgr);
// Confirm parsed data
router.post('/:ogrId/confirm', auth, rbac(['LECTURER']), ogrController.confirmOgr);
// Approve OGR
router.post('/:ogrId/approve', auth, ogrController.approveOgr);
// Reject OGR
router.post('/:ogrId/reject', auth, ogrController.rejectOgr);
// Audit OGR
router.get('/:ogrId/audit', auth, ogrController.auditOgr);

module.exports = router;
