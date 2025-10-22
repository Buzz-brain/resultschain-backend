const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const rbac = require('../middleware/rbac');

router.post('/login', authController.login);
router.post('/logout', require('../middleware/auth'), rbac(['LECTURER','HOD','ADVISER','DEAN','DVC','VC','ADMIN']), authController.logout);
router.get('/me', require('../middleware/auth'), rbac(['LECTURER','HOD','ADVISER','DEAN','DVC','VC','ADMIN']), authController.getMe);
router.post('/register', authController.register);

module.exports = router;
