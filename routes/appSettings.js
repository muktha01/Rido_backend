const express = require('express');
const router = express.Router();
const {
  getAppSettings,
  uploadBanner,
  uploadIcon,
  updateBanner,
  updateIcon,
  deleteBanner,
  deleteIcon,
  upload
} = require('../controllers/appSettingsController');
const { adminAuth } = require('../middlewares/adminAuth');

// Get app settings by type (public)
router.get('/:appType', getAppSettings);

// Upload banner (admin only)
router.post('/:appType/banners', adminAuth, upload.single('image'), uploadBanner);

// Upload icon (admin only)
router.post('/:appType/icons', adminAuth, upload.single('image'), uploadIcon);

// Update banner (admin only)
router.put('/:appType/banners/:bannerId', adminAuth, upload.single('image'), updateBanner);

// Update icon (admin only)
router.put('/:appType/icons/:iconId', adminAuth, upload.single('image'), updateIcon);

// Delete banner (admin only)
router.delete('/:appType/banners/:bannerId', adminAuth, deleteBanner);

// Delete icon (admin only)
router.delete('/:appType/icons/:iconId', adminAuth, deleteIcon);

module.exports = router;
