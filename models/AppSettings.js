const mongoose = require('mongoose');

const appSettingsSchema = new mongoose.Schema(
  {
    appType: {
      type: String,
      enum: ['customer', 'partner'],
      required: true
    },
    banners: [
      {
        name: {
          type: String,
          required: true
        },
        imageUrl: {
          type: String,
          required: true
        },
        isActive: {
          type: Boolean,
          default: true
        },
        order: {
          type: Number,
          default: 0
        }
      }
    ],
    icons: [
      {
        name: {
          type: String,
          required: true
        },
        imageUrl: {
          type: String,
          required: true
        },
        isActive: {
          type: Boolean,
          default: true
        },
        order: {
          type: Number,
          default: 0
        }
      }
    ],
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin'
    }
  },
  {
    timestamps: true
  }
);

// Ensure only one document per appType
appSettingsSchema.index({ appType: 1 }, { unique: true });

const AppSettings = mongoose.model('AppSettings', appSettingsSchema);

module.exports = AppSettings;
