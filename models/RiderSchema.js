// const mongoose = require("mongoose");

// const RiderSchema = new mongoose.Schema(
//   {
//     name: { type: String },
//     phone: { type: String, required: true, unique: true },

//     email: { type: String },
//     gender: { type: String, enum: ["male", "female", "other"] },

//     vehicleType: {
//       type: String,

//     },
//     driverName: { type: String },
//     driverPhone: { type: String },
//     selfDriving: { type: String },
//     fueltype: { type: String },
//     vehicleregisterNumber: { type: String },
//     walletBalance: { type: Number, default: 0 },
//     isBlocked: { type: String },
//     ispaidFees: { type: String, default: "false" },
//     step: { type: String, default: "1" },
//     selectCity: { type: String },
//     images: {
//       profilePhoto: { type: String },
//       FrontaadharCard: { type: String },
//       BackaadharCard: { type: String },
//       panCard: { type: String },
//       vehicleimageFront: { type: String },
//       vehicleimageBack: { type: String },
//       vehicleRcFront: { type: String },
//       vehicleRcBack: { type: String },
//       vehicleInsurence: { type: String },
//       drivingLicenseFront: { type: String },
//       drivingLicenseBack: { type: String },
//     },

//   },
//   { timestamps: true }
// );

// module.exports = mongoose.model("RaiderSchema", RiderSchema);

const mongoose = require('mongoose');

const RiderSchema = new mongoose.Schema(
  {
    riderId: { type: String, unique: true, sparse: true },
    referralCode: { type: String, unique: true, sparse: true },
    name: { type: String },
    phone: { type: String, required: true, unique: true },

    email: { type: String },
    gender: { type: String, enum: ['male', 'female', 'other'] },

    vehicleType: {
      type: String
    },
    vehicleSubType: { type: String },
    truckSize: { type: String },
    threeWType: { type: String },
    truckBodyType: { type: String },
    driverName: { type: String },
    driverPhone: { type: String },
    selfDriving: { type: String },
    fueltype: { type: String },
    vehicleregisterNumber: { type: String },
    walletBalance: { type: Number, default: 0 },
    isBlocked: { type: String, default: 'false' },
    blockReason: { type: String },
    blockedAt: { type: Date },
    unblockedAt: { type: Date },
    status: { type: String, default: 'active', enum: ['active', 'inactive', 'blocked', 'pending', 'approved'] },
    isOnline: { type: Boolean, default: false },
    lastLocationUpdate: { type: Date },
    lastSeen: { type: Date },
    lastStatusChangeAt: { type: Date }, // Track when isOnline was last changed
    currentLocation: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] }
    },
    ispaidFees: { type: String, default: 'false' },
    step: { type: String, default: '1' },
    selectCity: { type: String },
    images: {
      profilePhoto: { type: String },
      FrontaadharCard: { type: String },
      BackaadharCard: { type: String },
      panCard: { type: String },
      vehicleimageFront: { type: String },
      vehicleimageBack: { type: String },
      vehicleRcFront: { type: String },
      vehicleRcBack: { type: String },
      vehicleInsurence: { type: String },
      drivingLicenseFront: { type: String },
      drivingLicenseBack: { type: String }
    },
    // Document approval tracking
    documentApprovals: {
      type: Map,
      of: String,
      default: {}
    },
    // Document rejection reasons
    documentRejectionReasons: {
      type: Map,
      of: String,
      default: {}
    },
    // Overall document status and rejection reason
    documentStatus: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
    rejectionReason: { type: String },
    // Expo push notification token for background notifications
    expoPushToken: { type: String },
    // Rating system fields
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    totalReviews: { type: Number, default: 0 },
    ratingBreakdown: {
      oneStar: { type: Number, default: 0 },
      twoStar: { type: Number, default: 0 },
      threeStar: { type: Number, default: 0 },
      fourStar: { type: Number, default: 0 },
      fiveStar: { type: Number, default: 0 }
    },
    // Preferred area for receiving priority orders
    preferredArea: {
      enabled: { type: Boolean, default: false },
      name: { type: String },
      latitude: { type: Number },
      longitude: { type: Number },
      address: { type: String },
      updatedAt: { type: Date }
    },
    // Bank details for withdrawal
    bankDetails: {
      accountHolderName: { type: String },
      accountNumber: { type: String },
      ifscCode: { type: String },
      bankName: { type: String },
      branch: { type: String },
      upiId: { type: String },
      isVerified: { type: Boolean, default: false },
      verifiedAt: { type: Date },
      addedAt: { type: Date },
      updatedAt: { type: Date }
    },
    // Withdrawal settings and limits
    withdrawalSettings: {
      minimumBalance: { type: Number, default: 100 },
      processingFee: { type: Number, default: 0 },
      lastWithdrawalDate: { type: Date },
      dailyWithdrawalLimit: { type: Number, default: 10000 },
      monthlyWithdrawalLimit: { type: Number, default: 50000 }
    },
    // Wallet statistics
    walletStats: {
      totalEarnings: { type: Number, default: 0 },
      totalWithdrawals: { type: Number, default: 0 },
      totalRecharges: { type: Number, default: 0 },
      pendingWithdrawals: { type: Number, default: 0 },
      lastEarningDate: { type: Date },
      lastWithdrawalDate: { type: Date }
    },
    // Negative balance grace period tracking
    negativeBalanceGrace: {
      graceOrdersUsed: { type: Number, default: 0 },  // Track how many grace orders used (max 1)
      firstNegativeDate: { type: Date },               // When balance first went negative
      isBlockedForNegativeBalance: { type: Boolean, default: false }  // Block flag after grace exceeded
    }
  },
  { timestamps: true }
);

// Pre-save hook to generate riderId and referralCode
RiderSchema.pre('save', async function (next) {
  if (!this.riderId && this.isNew) {
    try {
      // Find the highest existing riderId to avoid race conditions
      const lastRider = await this.constructor.findOne(
        { riderId: { $exists: true, $ne: null } },
        { riderId: 1 }
      ).sort({ riderId: -1 }).lean();
      
      let nextNumber = 1;
      if (lastRider && lastRider.riderId) {
        // Extract number from riderId format "RDR0001"
        const match = lastRider.riderId.match(/RDR(\d+)/);
        if (match) {
          nextNumber = parseInt(match[1], 10) + 1;
        }
      }
      
      this.riderId = `RDR${String(nextNumber).padStart(4, '0')}`;
      console.log('✅ Generated riderId:', this.riderId, '(based on last:', lastRider?.riderId || 'none', ')');
    } catch (error) {
      console.error('❌ Error generating riderId:', error);
      // Fallback to timestamp-based ID to avoid blocking save
      this.riderId = `RDR${Date.now()}`;
    }
  }
  
  // Generate referral code if not exists (already unique with timestamp + random)
  if (!this.referralCode && this.isNew) {
    this.referralCode = `REF${Date.now()}${Math.floor(Math.random() * 10000)}`;
    console.log('✅ Generated referralCode:', this.referralCode);
  }
  
  next();
});

// Create geospatial index for location-based queries
RiderSchema.index({ currentLocation: '2dsphere' });

module.exports = mongoose.model('RaiderSchema', RiderSchema);
