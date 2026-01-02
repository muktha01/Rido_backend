const AppSettings = require('../models/AppSettings');
const cloudinary = require('../config/cloudinary');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for temporary file storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = 'uploads/temp';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: function (req, file, cb) {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'));
    }
  }
});

// Helper function to upload to Cloudinary
const uploadToCloudinary = async (filePath) => {
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder: 'app-settings',
      transformation: [{ width: 1000, height: 1000, crop: 'limit' }]
    });
    
    // Delete temp file after upload
    fs.unlinkSync(filePath);
    
    return result.secure_url;
  } catch (error) {
    // Delete temp file on error
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    throw error;
  }
};

// Get app settings by type
exports.getAppSettings = async (req, res) => {
  try {
    const { appType } = req.params;

    if (!['customer', 'partner'].includes(appType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid app type. Must be "customer" or "partner"'
      });
    }

    let settings = await AppSettings.findOne({ appType });

    // Create default settings if not exists
    if (!settings) {
      settings = await AppSettings.create({
        appType,
        banners: [],
        icons: []
      });
    }

    res.json({
      success: true,
      data: settings
    });
  } catch (error) {
    console.error('Get app settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch app settings',
      error: error.message
    });
  }
};

// Upload banner
exports.uploadBanner = async (req, res) => {
  try {
    const { appType } = req.params;
    const { name } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Image file is required'
      });
    }

    // Upload to Cloudinary
    const imageUrl = await uploadToCloudinary(req.file.path);

    let settings = await AppSettings.findOne({ appType });
    if (!settings) {
      settings = await AppSettings.create({ appType, banners: [], icons: [] });
    }

    const newBanner = {
      name,
      imageUrl,
      order: settings.banners.length
    };

    settings.banners.push(newBanner);
    settings.lastUpdatedBy = req.admin?._id;
    await settings.save();

    res.json({
      success: true,
      message: 'Banner uploaded successfully',
      data: settings
    });
  } catch (error) {
    console.error('Upload banner error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload banner',
      error: error.message
    });
  }
};

// Upload icon
exports.uploadIcon = async (req, res) => {
  try {
    const { appType } = req.params;
    const { name } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Image file is required'
      });
    }

    // Upload to Cloudinary
    const imageUrl = await uploadToCloudinary(req.file.path);

    let settings = await AppSettings.findOne({ appType });
    if (!settings) {
      settings = await AppSettings.create({ appType, banners: [], icons: [] });
    }

    const newIcon = {
      name,
      imageUrl,
      order: settings.icons.length
    };

    settings.icons.push(newIcon);
    settings.lastUpdatedBy = req.admin?._id;
    await settings.save();

    res.json({
      success: true,
      message: 'Icon uploaded successfully',
      data: settings
    });
  } catch (error) {
    console.error('Upload icon error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload icon',
      error: error.message
    });
  }
};

// Update banner
exports.updateBanner = async (req, res) => {
  try {
    const { appType, bannerId } = req.params;
    const { name } = req.body;

    const settings = await AppSettings.findOne({ appType });
    if (!settings) {
      return res.status(404).json({
        success: false,
        message: 'App settings not found'
      });
    }

    const banner = settings.banners.id(bannerId);
    if (!banner) {
      return res.status(404).json({
        success: false,
        message: 'Banner not found'
      });
    }

    if (name) banner.name = name;
    if (req.file) {
      const imageUrl = await uploadToCloudinary(req.file.path);
      banner.imageUrl = imageUrl;
    }

    settings.lastUpdatedBy = req.admin?._id;
    await settings.save();

    res.json({
      success: true,
      message: 'Banner updated successfully',
      data: settings
    });
  } catch (error) {
    console.error('Update banner error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update banner',
      error: error.message
    });
  }
};

// Update icon
exports.updateIcon = async (req, res) => {
  try {
    const { appType, iconId } = req.params;
    const { name } = req.body;

    const settings = await AppSettings.findOne({ appType });
    if (!settings) {
      return res.status(404).json({
        success: false,
        message: 'App settings not found'
      });
    }

    const icon = settings.icons.id(iconId);
    if (!icon) {
      return res.status(404).json({
        success: false,
        message: 'Icon not found'
      });
    }

    if (name) icon.name = name;
    if (req.file) {
      const imageUrl = await uploadToCloudinary(req.file.path);
      icon.imageUrl = imageUrl;
    }

    settings.lastUpdatedBy = req.admin?._id;
    await settings.save();

    res.json({
      success: true,
      message: 'Icon updated successfully',
      data: settings
    });
  } catch (error) {
    console.error('Update icon error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update icon',
      error: error.message
    });
  }
};

// Delete banner
exports.deleteBanner = async (req, res) => {
  try {
    const { appType, bannerId } = req.params;

    const settings = await AppSettings.findOne({ appType });
    if (!settings) {
      return res.status(404).json({
        success: false,
        message: 'App settings not found'
      });
    }

    const banner = settings.banners.id(bannerId);
    if (!banner) {
      return res.status(404).json({
        success: false,
        message: 'Banner not found'
      });
    }

    banner.remove();
    settings.lastUpdatedBy = req.admin?._id;
    await settings.save();

    res.json({
      success: true,
      message: 'Banner deleted successfully',
      data: settings
    });
  } catch (error) {
    console.error('Delete banner error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete banner',
      error: error.message
    });
  }
};

// Delete icon
exports.deleteIcon = async (req, res) => {
  try {
    const { appType, iconId } = req.params;

    const settings = await AppSettings.findOne({ appType });
    if (!settings) {
      return res.status(404).json({
        success: false,
        message: 'App settings not found'
      });
    }

    const icon = settings.icons.id(iconId);
    if (!icon) {
      return res.status(404).json({
        success: false,
        message: 'Icon not found'
      });
    }

    icon.remove();
    settings.lastUpdatedBy = req.admin?._id;
    await settings.save();

    res.json({
      success: true,
      message: 'Icon deleted successfully',
      data: settings
    });
  } catch (error) {
    console.error('Delete icon error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete icon',
      error: error.message
    });
  }
};

// Export upload middleware
exports.upload = upload;
