const express = require('express');
const router = express.Router();

const {
  createUser,
  getProfile,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
  blockUser,
  unblockUser,
  exportCustomersToExcel,
  exportCustomersDocuments,
  getCustomerOrders,
  getCustomerWalletDetails,
  getCustomerReferralDetails,
  updatePushToken
} = require('../controllers/userController');
const upload = require('../utils/multerConfig');
const { auth } = require('../middlewares/auth');

router.post('/add', upload.single('profilePhoto'), createUser);
router.get('/me', auth, getProfile);
router.post('/update-push-token', updatePushToken); // Update customer push token

// Export routes - MUST be before /:id route to avoid conflicts
router.get('/dev/export/excel', exportCustomersToExcel);
router.get('/dev/export/documents', exportCustomersDocuments);

// Admin routes for user management
router.get('/dev/all', getAllUsers);
router.get('/dev/:id', getUserById);
router.get('/dev/:id/orders', getCustomerOrders);
router.get('/dev/:id/wallet', getCustomerWalletDetails);
router.get('/dev/:id/referrals', getCustomerReferralDetails);
router.put('/dev/:id', upload.single('profilePhoto'), updateUser);
router.delete('/dev/:id', deleteUser);
router.patch('/dev/:id/block', blockUser);
router.patch('/dev/:id/unblock', unblockUser);

module.exports = router;
