const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const auth = require('../middleware/auth');
const rbac = require('../middleware/rbac');

// Create user (Admin only)
router.post('/', auth, rbac(['ADMIN']), userController.createUser);
// Get all users (Admin only)
router.get('/', auth, rbac(['ADMIN']), userController.getAllUsers);
// Get own profile
router.get('/me', auth, userController.getMe);
// Update own profile
router.put('/me', auth, userController.updateMe);
// Delete user (Admin only)
router.delete('/:id', auth, rbac(['ADMIN']), userController.deleteUser);

module.exports = router;
