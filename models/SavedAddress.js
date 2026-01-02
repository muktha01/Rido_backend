const mongoose = require('mongoose');

const SavedAddressSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      index: true
    },
    tag: {
      type: String,
      enum: ['Home', 'Shop', 'Office', 'Other'],
      required: true
    },
    address: {
      type: String,
      required: true
    },
    latitude: {
      type: Number,
      required: true
    },
    longitude: {
      type: Number,
      required: true
    },
    house: {
      type: String, // Apartment/Shop number
      default: null
    },
    receiverName: {
      type: String,
      default: null
    },
    receiverMobile: {
      type: String,
      default: null
    },
    isDefault: {
      type: Boolean,
      default: false
    },
    isActive: {
      type: Boolean,
      default: true
    },
    displayName: {
      type: String, // Custom name for the address (e.g., "Mom's House")
      default: null
    }
  },
  { timestamps: true }
);

// Index for finding user's saved addresses
SavedAddressSchema.index({ userId: 1, isActive: 1 });

// Ensure only one default address per user
SavedAddressSchema.pre('save', async function(next) {
  if (this.isDefault) {
    await mongoose.model('SavedAddress').updateMany(
      { userId: this.userId, _id: { $ne: this._id } },
      { isDefault: false }
    );
  }
  next();
});

module.exports = mongoose.model('SavedAddress', SavedAddressSchema);
