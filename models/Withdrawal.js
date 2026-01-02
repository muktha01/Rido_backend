const mongoose = require('mongoose');

const withdrawalSchema = new mongoose.Schema(
  {
    // Rider reference
    riderId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'RaiderSchema', 
      required: true 
    },
    
    // Withdrawal details
    requestedAmount: { 
      type: Number, 
      required: true,
      min: 0
    },
    processingFee: { 
      type: Number, 
      default: 0,
      min: 0
    },
    netAmount: { 
      type: Number, 
      required: true,
      min: 0
    },
    
    // Status tracking
    status: { 
      type: String, 
      enum: [
        'pending',      // Just requested
        'processing',   // Being processed by admin
        'completed',    // Successfully transferred
        'failed',       // Transfer failed
        'cancelled'     // Cancelled by rider or admin
      ],
      default: 'pending',
      required: true
    },
    
    // Bank details snapshot (captured at time of request)
    bankDetails: {
      accountHolderName: { type: String, required: true },
      accountNumber: { type: String, required: true },
      ifscCode: { type: String },
      bankName: { type: String, required: true },
      branch: { type: String },
      upiId: { type: String }
    },
    
    // Payment processing details
    utrNumber: { type: String },                    // Unique Transaction Reference
    transactionId: { type: String, unique: true },  // Internal transaction ID
    
    // Reference to Transaction record
    transactionRecordId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Transaction' 
    },
    
    // Timestamps
    requestedAt: { type: Date, default: Date.now },
    processedAt: { type: Date },
    completedAt: { type: Date },
    cancelledAt: { type: Date },
    
    // Admin processing
    processedBy: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Admin' 
    },
    approvedBy: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Admin' 
    },
    
    // Remarks and notes
    remarks: { type: String },
    adminNotes: { type: String },
    cancellationReason: { type: String },
    failureReason: { type: String },
    
    // Rider's wallet balance at time of request
    walletBalanceAtRequest: { type: Number },
    
    // Verification and security
    otpVerified: { type: Boolean, default: false },
    otpVerifiedAt: { type: Date },
    ipAddress: { type: String },
    deviceInfo: { type: String },
    
    // Payment method (for future expansion)
    paymentMethod: {
      type: String,
      enum: ['bank_transfer', 'upi', 'cheque'],
      default: 'bank_transfer'
    },
    
    // Priority (for admin processing queue)
    priority: {
      type: String,
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal'
    },
    
    // Auto-processing flag
    autoProcessed: { type: Boolean, default: false },
    
    // Notification status
    notificationSent: { type: Boolean, default: false },
    notificationSentAt: { type: Date }
  },
  { 
    timestamps: true 
  }
);

// Indexes for performance
withdrawalSchema.index({ riderId: 1, createdAt: -1 });
withdrawalSchema.index({ status: 1 });
withdrawalSchema.index({ transactionId: 1 });
withdrawalSchema.index({ requestedAt: -1 });

// Pre-save hook to generate transaction ID
withdrawalSchema.pre('save', async function(next) {
  if (this.isNew && !this.transactionId) {
    const count = await this.constructor.countDocuments();
    this.transactionId = `WTH${Date.now()}${String(count + 1).padStart(5, '0')}`;
  }
  
  // Calculate net amount if not set
  if (this.isNew && !this.netAmount) {
    this.netAmount = this.requestedAmount - (this.processingFee || 0);
  }
  
  next();
});

// Instance methods
withdrawalSchema.methods.approve = async function(adminId, utrNumber, remarks) {
  this.status = 'completed';
  this.completedAt = new Date();
  this.processedAt = new Date();
  this.processedBy = adminId;
  this.approvedBy = adminId;
  this.utrNumber = utrNumber;
  this.adminNotes = remarks;
  return this.save();
};

withdrawalSchema.methods.reject = async function(adminId, reason) {
  this.status = 'failed';
  this.processedAt = new Date();
  this.processedBy = adminId;
  this.failureReason = reason;
  return this.save();
};

withdrawalSchema.methods.cancel = async function(reason) {
  this.status = 'cancelled';
  this.cancelledAt = new Date();
  this.cancellationReason = reason;
  return this.save();
};

// Static methods
withdrawalSchema.statics.getPendingWithdrawals = function(riderId) {
  return this.find({ 
    riderId, 
    status: { $in: ['pending', 'processing'] } 
  }).sort({ createdAt: -1 });
};

withdrawalSchema.statics.getTotalWithdrawn = async function(riderId) {
  const result = await this.aggregate([
    { 
      $match: { 
        riderId: mongoose.Types.ObjectId(riderId), 
        status: 'completed' 
      } 
    },
    { 
      $group: { 
        _id: null, 
        total: { $sum: '$netAmount' } 
      } 
    }
  ]);
  
  return result.length > 0 ? result[0].total : 0;
};

module.exports = mongoose.model('Withdrawal', withdrawalSchema);
