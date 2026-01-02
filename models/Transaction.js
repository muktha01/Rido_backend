const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "RaidoDropUsers", required: true },
    amount: { type: Number, required: true },
    type: { type: String, enum: ["credit", "debit"], required: true },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
    description: { type: String },
    // Enhanced transaction categorization
    category: { 
      type: String, 
      enum: [
        'booking_earning',    // Rider earning from completed booking
        'recharge',           // Wallet recharge/top-up
        'withdrawal',         // Withdrawal to bank
        'refund',             // Refund for cancelled booking
        'deduction',          // General deduction
        'penalty',            // Penalty charges
        'bonus',              // Bonus/incentive
        'platform_fee',       // Platform fee deduction
        'commission',         // Commission earned
        'adjustment',         // Manual adjustment
        'other'               // Other transactions
      ],
      default: 'other'
    },
    // Transaction status for tracking
    status: { 
      type: String, 
      enum: ['pending', 'completed', 'failed', 'cancelled', 'processing'],
      default: 'completed'
    },
    // Additional metadata for detailed tracking
    metadata: {
      platformFee: { type: Number },          // Platform fee deducted
      riderEarning: { type: Number },         // Net rider earning
      totalAmount: { type: Number },          // Total booking amount
      paymentMethod: { type: String },        // cash, online, wallet
      bookingDetails: {
        bookingId: { type: String },
        pickupLocation: { type: String },
        dropLocation: { type: String },
        distance: { type: Number },
        duration: { type: Number }
      }
    },
    // Withdrawal specific details
    withdrawalDetails: {
      requestedAmount: { type: Number },
      processingFee: { type: Number },
      netAmount: { type: Number },
      accountNumber: { type: String },
      bankName: { type: String },
      ifscCode: { type: String },
      upiId: { type: String },
      utrNumber: { type: String },            // Unique Transaction Reference
      processedAt: { type: Date },
      processedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin" },
      remarks: { type: String }
    },
    // Reference to withdrawal request
    withdrawalId: { type: mongoose.Schema.Types.ObjectId, ref: "Withdrawal" },
    // Opening and closing balance for audit trail
    openingBalance: { type: Number },
    closingBalance: { type: Number },
    // Admin notes and remarks
    adminNotes: { type: String },
    // IP address and device info for security
    ipAddress: { type: String },
    deviceInfo: { type: String }
  },
  { timestamps: true }
);

// Index for faster queries
transactionSchema.index({ userId: 1, createdAt: -1 });
transactionSchema.index({ bookingId: 1 });
transactionSchema.index({ category: 1, status: 1 });
transactionSchema.index({ withdrawalId: 1 });

module.exports = mongoose.model("Transaction", transactionSchema);
