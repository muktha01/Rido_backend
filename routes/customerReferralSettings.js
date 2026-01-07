const express = require('express');
const router = express.Router();
const customerReferralSettingsController = require('../controllers/customerReferralSettingsController');
const { auth, isAdmin } = require('../middlewares/auth');
const { adminAuth } = require('../middlewares/adminAuth');

// Get customer referral settings (temporarily without auth for testing)
router.get('/', customerReferralSettingsController.getSettings);

// Update customer referral settings (temporarily without auth for testing)
router.put('/', customerReferralSettingsController.updateSettings);

// Toggle customer referral program on/off (temporarily without auth for testing)
router.patch('/toggle', customerReferralSettingsController.toggleProgram);

module.exports = router;
