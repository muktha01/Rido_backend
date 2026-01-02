const express = require('express');
const router = express.Router();
const {
  getUserSavedAddresses,
  getSavedAddressById,
  createSavedAddress,
  updateSavedAddress,
  deleteSavedAddress,
  setDefaultAddress,
  getDefaultAddress,
  quickSaveAddress
} = require('../controllers/savedAddressController');
const { auth } = require('../middlewares/auth');

// Get all saved addresses for a user
router.get('/user/:userId', getUserSavedAddresses);

// Get default saved address for a user
router.get('/user/:userId/default', getDefaultAddress);

// Get single saved address by ID
router.get('/:addressId', getSavedAddressById);

// Create new saved address
router.post('/create', createSavedAddress);

// Quick save address (used during booking flow)
router.post('/quick-save', quickSaveAddress);

// Update saved address
router.put('/:addressId', updateSavedAddress);

// Set address as default
router.patch('/:addressId/set-default', setDefaultAddress);

// Delete saved address (soft delete)
router.delete('/:addressId', deleteSavedAddress);

module.exports = router;
