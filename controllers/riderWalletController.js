const Rider = require('../models/RiderSchema');
const Transaction = require('../models/Transaction');
const Withdrawal = require('../models/Withdrawal');
const mongoose = require('mongoose');
const { sendPushNotification } = require('../utils/pushNotifications');

// Get rider wallet balance
exports.getRiderBalance = async (req, res) => {
  try {
    const { phone } = req.query;
    if (!phone) return res.status(400).json({ message: 'Phone number required' });
    
    const rider = await Rider.findOne({ phone });
    if (!rider) return res.status(404).json({ message: 'Rider not found' });
    
    res.json({ balance: rider.walletBalance || 0, riderId: rider._id });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Credit rider wallet
exports.creditRiderWallet = async (req, res) => {
  try {
    const { riderId, amount, bookingId, description } = req.body;
    if (!riderId || !amount) return res.status(400).json({ message: 'riderId and amount required' });
    
    // Update rider wallet
    const rider = await Rider.findById(riderId);
    if (!rider) return res.status(404).json({ message: 'Rider not found' });
    
    rider.walletBalance = (rider.walletBalance || 0) + Number(amount);
    await rider.save();
    
    // Create transaction
    const txn = await Transaction.create({
      userId: riderId,
      amount,
      type: 'credit',
      bookingId,
      description: description || 'Wallet top-up',
    });
    
    res.json({ 
      message: 'Rider wallet credited', 
      balance: rider.walletBalance,
      transaction: txn 
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Debit rider wallet
exports.debitRiderWallet = async (req, res) => {
  try {
    const { riderId, amount, bookingId, description } = req.body;
    if (!riderId || !amount) return res.status(400).json({ message: 'riderId and amount required' });
    
    // Update rider wallet
    const rider = await Rider.findById(riderId);
    if (!rider) return res.status(404).json({ message: 'Rider not found' });
    
    if ((rider.walletBalance || 0) < amount) {
      return res.status(400).json({ message: 'Insufficient balance' });
    }
    
    rider.walletBalance = (rider.walletBalance || 0) - Number(amount);
    await rider.save();
    
    // Create transaction
    const txn = await Transaction.create({
      userId: riderId,
      amount,
      type: 'debit',
      bookingId,
      description: description || 'Wallet debit',
    });
    
    res.json({ 
      message: 'Rider wallet debited', 
      balance: rider.walletBalance,
      transaction: txn 
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Get rider wallet transaction history
exports.getRiderWalletHistory = async (req, res) => {
  try {
    const { riderId } = req.query;
    if (!riderId) return res.status(400).json({ message: 'riderId required' });
    
    const txns = await Transaction.find({ userId: riderId }).sort({ createdAt: -1 });
    res.json(txns);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Add money to rider wallet (for app usage)
exports.addMoneyToRider = async (req, res) => {
  try {
    const { riderId, amount } = req.body;
    if (!riderId || !amount || amount <= 0) {
      return res.status(400).json({ message: 'Valid riderId and amount required' });
    }
    
    const rider = await Rider.findById(riderId);
    if (!rider) return res.status(404).json({ message: 'Rider not found' });
    
    const openingBalance = rider.walletBalance || 0;
    rider.walletBalance = openingBalance + Number(amount);
    
    // Update wallet stats
    if (!rider.walletStats) rider.walletStats = {};
    rider.walletStats.totalRecharges = (rider.walletStats.totalRecharges || 0) + Number(amount);
    
    // ============================================
    // AUTOMATICALLY UNBLOCK RIDER WHEN RECHARGED
    // ============================================
    let wasWalletBlocked = false;
    if (rider.negativeBalanceGrace?.isBlockedForNegativeBalance === true) {
      wasWalletBlocked = true;
    }
    
    if (rider.walletBalance >= 100) {
      console.log(`💰 Wallet recharged to ₹${rider.walletBalance} - Unblocking rider`);
      
      // Unblock rider completely
      rider.isBlocked = 'false';
      rider.blockReason = null;
      rider.unblockedAt = new Date();
      
      // Reset negative balance tracking
      rider.negativeBalanceGrace = {
        graceOrdersUsed: 0,
        firstNegativeDate: null,
        isBlockedForNegativeBalance: false
      };
      
      console.log(`✅ Rider unblocked - Can now go online and accept orders`);
    }
    
    await rider.save();
    
    // ============================================
    // SEND REAL-TIME PUSH NOTIFICATION IF UNBLOCKED
    // ============================================
    if (wasWalletBlocked && rider.walletBalance >= 100 && rider.isBlocked === 'false') {
      console.log(`📲 Sending unblock notification to rider ${rider.phone}`);
      
      if (rider.expoPushToken) {
        try {
          await sendPushNotification(rider.expoPushToken, {
            title: '✅ Account Activated',
            body: `Your wallet has been recharged to ₹${rider.walletBalance.toFixed(2)}. You can now go online and accept orders!`,
            data: {
              type: 'WALLET_UNBLOCKED',
              walletBalance: rider.walletBalance,
              isBlocked: false,
              timestamp: new Date().toISOString()
            }
          });
          console.log(`✅ Unblock notification sent successfully`);
        } catch (notifError) {
          console.error(`❌ Failed to send unblock notification:`, notifError.message);
        }
      } else {
        console.log(`⚠️ No push token found for rider ${rider.phone}`);
      }
    }
    
    const transaction = await Transaction.create({ 
      userId: riderId, 
      type: 'credit', 
      amount, 
      category: 'recharge',
      description: 'Wallet top-up',
      openingBalance,
      closingBalance: rider.walletBalance
    });
    
    res.json({ 
      balance: rider.walletBalance,
      transaction,
      unblocked: wasWalletBlocked && rider.isBlocked === 'false',
      isBlocked: rider.isBlocked,
      blockReason: rider.blockReason
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================================
// BANK DETAILS MANAGEMENT
// ============================================

// Add or update bank details
exports.addBankDetails = async (req, res) => {
  try {
    const { riderId, accountHolderName, accountNumber, ifscCode, bankName, branch, upiId } = req.body;
    
    if (!riderId || !accountHolderName || !accountNumber || !bankName) {
      return res.status(400).json({ 
        message: 'riderId, accountHolderName, accountNumber, and bankName are required' 
      });
    }
    
    const rider = await Rider.findById(riderId);
    if (!rider) return res.status(404).json({ message: 'Rider not found' });
    
    // Update bank details
    rider.bankDetails = {
      accountHolderName,
      accountNumber,
      ifscCode: ifscCode || '',
      bankName,
      branch: branch || '',
      upiId: upiId || '',
      isVerified: false, // Requires admin verification
      addedAt: rider.bankDetails?.addedAt || new Date(),
      updatedAt: new Date()
    };
    
    await rider.save();
    
    res.json({ 
      message: 'Bank details added successfully',
      bankDetails: {
        ...rider.bankDetails,
        accountNumber: '****' + accountNumber.slice(-4) // Mask account number
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Get bank details
exports.getBankDetails = async (req, res) => {
  try {
    const { riderId } = req.query;
    if (!riderId) return res.status(400).json({ message: 'riderId required' });
    
    const rider = await Rider.findById(riderId);
    if (!rider) return res.status(404).json({ message: 'Rider not found' });
    
    if (!rider.bankDetails || !rider.bankDetails.accountNumber) {
      return res.status(404).json({ 
        message: 'Bank details not found',
        hasBankDetails: false
      });
    }
    
    // Return masked account number for security
    res.json({
      hasBankDetails: true,
      bankDetails: {
        accountHolderName: rider.bankDetails.accountHolderName,
        accountNumber: '****' + rider.bankDetails.accountNumber.slice(-4),
        ifscCode: rider.bankDetails.ifscCode,
        bankName: rider.bankDetails.bankName,
        branch: rider.bankDetails.branch,
        upiId: rider.bankDetails.upiId,
        isVerified: rider.bankDetails.isVerified,
        addedAt: rider.bankDetails.addedAt,
        updatedAt: rider.bankDetails.updatedAt
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Update bank details
exports.updateBankDetails = async (req, res) => {
  try {
    const { riderId, accountHolderName, accountNumber, ifscCode, bankName, branch, upiId } = req.body;
    
    if (!riderId) {
      return res.status(400).json({ message: 'riderId is required' });
    }
    
    const rider = await Rider.findById(riderId);
    if (!rider) return res.status(404).json({ message: 'Rider not found' });
    
    if (!rider.bankDetails) {
      rider.bankDetails = {};
    }
    
    // Update only provided fields
    if (accountHolderName) rider.bankDetails.accountHolderName = accountHolderName;
    if (accountNumber) rider.bankDetails.accountNumber = accountNumber;
    if (ifscCode) rider.bankDetails.ifscCode = ifscCode;
    if (bankName) rider.bankDetails.bankName = bankName;
    if (branch) rider.bankDetails.branch = branch;
    if (upiId) rider.bankDetails.upiId = upiId;
    
    rider.bankDetails.updatedAt = new Date();
    rider.bankDetails.isVerified = false; // Reset verification on update
    
    await rider.save();
    
    res.json({ 
      message: 'Bank details updated successfully',
      bankDetails: {
        ...rider.bankDetails,
        accountNumber: '****' + rider.bankDetails.accountNumber.slice(-4)
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Verify bank details (Admin only)
exports.verifyBankDetails = async (req, res) => {
  try {
    const { riderId, verified } = req.body;
    
    if (!riderId) {
      return res.status(400).json({ message: 'riderId is required' });
    }
    
    const rider = await Rider.findById(riderId);
    if (!rider) return res.status(404).json({ message: 'Rider not found' });
    
    if (!rider.bankDetails || !rider.bankDetails.accountNumber) {
      return res.status(404).json({ message: 'No bank details found to verify' });
    }
    
    rider.bankDetails.isVerified = verified === true;
    rider.bankDetails.verifiedAt = verified === true ? new Date() : null;
    
    await rider.save();
    
    res.json({ 
      message: `Bank details ${verified ? 'verified' : 'unverified'} successfully`,
      isVerified: rider.bankDetails.isVerified
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================================
// WITHDRAWAL MANAGEMENT
// ============================================

// Request withdrawal
exports.requestWithdrawal = async (req, res) => {
  try {
    const { riderId, amount, paymentMethod } = req.body;
    
    if (!riderId || !amount || amount <= 0) {
      return res.status(400).json({ message: 'Valid riderId and amount required' });
    }
    
    const rider = await Rider.findById(riderId);
    if (!rider) return res.status(404).json({ message: 'Rider not found' });
    
    // Check if bank details exist
    if (!rider.bankDetails || !rider.bankDetails.accountNumber) {
      return res.status(400).json({ 
        message: 'Please add bank details before requesting withdrawal',
        code: 'BANK_DETAILS_REQUIRED'
      });
    }
    
    // Check if bank details are verified
    if (!rider.bankDetails.isVerified) {
      return res.status(400).json({ 
        message: 'Bank details are pending verification. Please wait for admin approval.',
        code: 'BANK_DETAILS_NOT_VERIFIED'
      });
    }
    
    // Minimum withdrawal amount
    const minWithdrawal = 500;
    if (amount < minWithdrawal) {
      return res.status(400).json({ 
        message: `Minimum withdrawal amount is ₹${minWithdrawal}`,
        code: 'BELOW_MINIMUM'
      });
    }
    
    // Check wallet balance
    const currentBalance = rider.walletBalance || 0;
    const minimumBalance = rider.withdrawalSettings?.minimumBalance || 100;
    
    if (currentBalance < amount) {
      return res.status(400).json({ 
        message: 'Insufficient wallet balance',
        availableBalance: currentBalance,
        code: 'INSUFFICIENT_BALANCE'
      });
    }
    
    if (currentBalance - amount < minimumBalance) {
      return res.status(400).json({ 
        message: `Minimum balance of ₹${minimumBalance} must be maintained`,
        code: 'MINIMUM_BALANCE_REQUIRED'
      });
    }
    
    // Check daily/monthly limits
    const dailyLimit = rider.withdrawalSettings?.dailyWithdrawalLimit || 10000;
    if (amount > dailyLimit) {
      return res.status(400).json({ 
        message: `Daily withdrawal limit is ₹${dailyLimit}`,
        code: 'DAILY_LIMIT_EXCEEDED'
      });
    }
    
    // Calculate processing fee
    const processingFee = rider.withdrawalSettings?.processingFee || 0;
    const netAmount = amount - processingFee;
    
    // Create withdrawal request
    const withdrawal = await Withdrawal.create({
      riderId,
      requestedAmount: amount,
      processingFee,
      netAmount,
      status: 'pending',
      bankDetails: {
        accountHolderName: rider.bankDetails.accountHolderName,
        accountNumber: rider.bankDetails.accountNumber,
        ifscCode: rider.bankDetails.ifscCode,
        bankName: rider.bankDetails.bankName,
        branch: rider.bankDetails.branch,
        upiId: rider.bankDetails.upiId
      },
      walletBalanceAtRequest: currentBalance,
      paymentMethod: paymentMethod || 'bank_transfer',
      ipAddress: req.ip,
      deviceInfo: req.headers['user-agent']
    });
    
    // Deduct from wallet immediately (will be refunded if withdrawal fails)
    const openingBalance = rider.walletBalance;
    rider.walletBalance = currentBalance - amount;
    
    // Update wallet stats
    if (!rider.walletStats) rider.walletStats = {};
    rider.walletStats.pendingWithdrawals = (rider.walletStats.pendingWithdrawals || 0) + amount;
    
    await rider.save();
    
    // Create transaction record
    const transaction = await Transaction.create({
      userId: riderId,
      amount,
      type: 'debit',
      category: 'withdrawal',
      status: 'pending',
      description: `Withdrawal request - ${withdrawal.transactionId}`,
      withdrawalId: withdrawal._id,
      withdrawalDetails: {
        requestedAmount: amount,
        processingFee,
        netAmount,
        accountNumber: rider.bankDetails.accountNumber,
        bankName: rider.bankDetails.bankName,
        ifscCode: rider.bankDetails.ifscCode
      },
      openingBalance,
      closingBalance: rider.walletBalance
    });
    
    withdrawal.transactionRecordId = transaction._id;
    await withdrawal.save();
    
    res.json({
      message: 'Withdrawal request submitted successfully',
      withdrawal: {
        id: withdrawal._id,
        transactionId: withdrawal.transactionId,
        requestedAmount: withdrawal.requestedAmount,
        processingFee: withdrawal.processingFee,
        netAmount: withdrawal.netAmount,
        status: withdrawal.status,
        requestedAt: withdrawal.requestedAt,
        bankDetails: {
          bankName: withdrawal.bankDetails.bankName,
          accountNumber: '****' + withdrawal.bankDetails.accountNumber.slice(-4)
        }
      },
      newBalance: rider.walletBalance
    });
  } catch (err) {
    console.error('Withdrawal request error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Get withdrawal history
exports.getWithdrawalHistory = async (req, res) => {
  try {
    const { riderId, status, limit = 50 } = req.query;
    
    if (!riderId) return res.status(400).json({ message: 'riderId required' });
    
    const query = { riderId };
    if (status) query.status = status;
    
    const withdrawals = await Withdrawal.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));
    
    // Mask account numbers
    const maskedWithdrawals = withdrawals.map(w => ({
      ...w.toObject(),
      bankDetails: {
        ...w.bankDetails,
        accountNumber: '****' + w.bankDetails.accountNumber.slice(-4)
      }
    }));
    
    res.json(maskedWithdrawals);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Get single withdrawal details
exports.getWithdrawalDetails = async (req, res) => {
  try {
    const { withdrawalId } = req.params;
    
    if (!withdrawalId) {
      return res.status(400).json({ message: 'withdrawalId required' });
    }
    
    const withdrawal = await Withdrawal.findById(withdrawalId);
    if (!withdrawal) {
      return res.status(404).json({ message: 'Withdrawal not found' });
    }
    
    // Mask account number
    const response = withdrawal.toObject();
    response.bankDetails.accountNumber = '****' + response.bankDetails.accountNumber.slice(-4);
    
    res.json(response);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Cancel withdrawal (by rider)
exports.cancelWithdrawal = async (req, res) => {
  try {
    const { withdrawalId } = req.params;
    const { reason } = req.body;
    
    if (!withdrawalId) {
      return res.status(400).json({ message: 'withdrawalId required' });
    }
    
    const withdrawal = await Withdrawal.findById(withdrawalId);
    if (!withdrawal) {
      return res.status(404).json({ message: 'Withdrawal not found' });
    }
    
    // Can only cancel pending withdrawals
    if (withdrawal.status !== 'pending') {
      return res.status(400).json({ 
        message: `Cannot cancel withdrawal with status: ${withdrawal.status}` 
      });
    }
    
    // Update withdrawal status
    withdrawal.status = 'cancelled';
    withdrawal.cancelledAt = new Date();
    withdrawal.cancellationReason = reason || 'Cancelled by rider';
    await withdrawal.save();
    
    // Refund amount to wallet
    const rider = await Rider.findById(withdrawal.riderId);
    if (rider) {
      const openingBalance = rider.walletBalance || 0;
      rider.walletBalance = openingBalance + withdrawal.requestedAmount;
      
      // Update wallet stats
      if (rider.walletStats) {
        rider.walletStats.pendingWithdrawals = Math.max(
          0, 
          (rider.walletStats.pendingWithdrawals || 0) - withdrawal.requestedAmount
        );
      }
      
      await rider.save();
      
      // Update transaction status
      if (withdrawal.transactionRecordId) {
        await Transaction.findByIdAndUpdate(withdrawal.transactionRecordId, {
          status: 'cancelled',
          closingBalance: rider.walletBalance
        });
      }
      
      // Create refund transaction
      await Transaction.create({
        userId: withdrawal.riderId,
        amount: withdrawal.requestedAmount,
        type: 'credit',
        category: 'refund',
        status: 'completed',
        description: `Refund for cancelled withdrawal - ${withdrawal.transactionId}`,
        withdrawalId: withdrawal._id,
        openingBalance,
        closingBalance: rider.walletBalance
      });
    }
    
    res.json({
      message: 'Withdrawal cancelled and amount refunded',
      withdrawal,
      refundedAmount: withdrawal.requestedAmount
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Process withdrawal (Admin only)
exports.processWithdrawal = async (req, res) => {
  try {
    const { withdrawalId } = req.params;
    const { status, utrNumber, remarks, adminId } = req.body;
    
    if (!withdrawalId || !status) {
      return res.status(400).json({ message: 'withdrawalId and status required' });
    }
    
    const withdrawal = await Withdrawal.findById(withdrawalId);
    if (!withdrawal) {
      return res.status(404).json({ message: 'Withdrawal not found' });
    }
    
    const rider = await Rider.findById(withdrawal.riderId);
    if (!rider) {
      return res.status(404).json({ message: 'Rider not found' });
    }
    
    if (status === 'completed') {
      // Mark as completed
      withdrawal.status = 'completed';
      withdrawal.completedAt = new Date();
      withdrawal.processedAt = new Date();
      withdrawal.utrNumber = utrNumber;
      withdrawal.adminNotes = remarks;
      if (adminId) withdrawal.processedBy = adminId;
      
      // Update wallet stats
      if (!rider.walletStats) rider.walletStats = {};
      rider.walletStats.totalWithdrawals = (rider.walletStats.totalWithdrawals || 0) + withdrawal.netAmount;
      rider.walletStats.pendingWithdrawals = Math.max(0, (rider.walletStats.pendingWithdrawals || 0) - withdrawal.requestedAmount);
      rider.walletStats.lastWithdrawalDate = new Date();
      
      await rider.save();
      
      // Update transaction status
      if (withdrawal.transactionRecordId) {
        await Transaction.findByIdAndUpdate(withdrawal.transactionRecordId, {
          status: 'completed',
          'withdrawalDetails.utrNumber': utrNumber,
          'withdrawalDetails.processedAt': new Date(),
          'withdrawalDetails.remarks': remarks
        });
      }
      
    } else if (status === 'failed') {
      // Mark as failed and refund
      withdrawal.status = 'failed';
      withdrawal.processedAt = new Date();
      withdrawal.failureReason = remarks;
      if (adminId) withdrawal.processedBy = adminId;
      
      // Refund to wallet
      const openingBalance = rider.walletBalance || 0;
      rider.walletBalance = openingBalance + withdrawal.requestedAmount;
      
      // Update wallet stats
      if (rider.walletStats) {
        rider.walletStats.pendingWithdrawals = Math.max(0, (rider.walletStats.pendingWithdrawals || 0) - withdrawal.requestedAmount);
      }
      
      await rider.save();
      
      // Update transaction status
      if (withdrawal.transactionRecordId) {
        await Transaction.findByIdAndUpdate(withdrawal.transactionRecordId, {
          status: 'failed',
          closingBalance: rider.walletBalance
        });
      }
      
      // Create refund transaction
      await Transaction.create({
        userId: withdrawal.riderId,
        amount: withdrawal.requestedAmount,
        type: 'credit',
        category: 'refund',
        status: 'completed',
        description: `Refund for failed withdrawal - ${withdrawal.transactionId}`,
        withdrawalId: withdrawal._id,
        openingBalance,
        closingBalance: rider.walletBalance
      });
    }
    
    await withdrawal.save();
    
    res.json({
      message: `Withdrawal ${status} successfully`,
      withdrawal
    });
  } catch (err) {
    console.error('Process withdrawal error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================================
// BALANCE & TRANSACTION DETAILS
// ============================================

// Get balance breakdown
exports.getBalanceBreakdown = async (req, res) => {
  try {
    const { riderId } = req.query;
    if (!riderId) return res.status(400).json({ message: 'riderId required' });
    
    const rider = await Rider.findById(riderId);
    if (!rider) return res.status(404).json({ message: 'Rider not found' });
    
    // Get pending withdrawals
    const pendingWithdrawals = await Withdrawal.find({
      riderId,
      status: { $in: ['pending', 'processing'] }
    });
    
    const pendingAmount = pendingWithdrawals.reduce((sum, w) => sum + w.requestedAmount, 0);
    
    const availableBalance = (rider.walletBalance || 0);
    const totalBalance = availableBalance + pendingAmount;
    
    res.json({
      totalBalance,
      availableBalance,
      pendingWithdrawals: pendingAmount,
      minimumBalance: rider.withdrawalSettings?.minimumBalance || 100,
      withdrawableAmount: Math.max(0, availableBalance - (rider.withdrawalSettings?.minimumBalance || 100)),
      stats: rider.walletStats || {
        totalEarnings: 0,
        totalWithdrawals: 0,
        totalRecharges: 0,
        pendingWithdrawals: 0
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Get detailed transaction history with filters
exports.getDetailedTransactions = async (req, res) => {
  try {
    const { riderId, category, type, status, startDate, endDate, limit = 100 } = req.query;
    
    if (!riderId) return res.status(400).json({ message: 'riderId required' });
    
    const query = { userId: riderId };
    
    if (category) query.category = category;
    if (type) query.type = type;
    if (status) query.status = status;
    
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }
    
    const transactions = await Transaction.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .populate('bookingId', 'bookingId pickupLocation dropLocation');
    
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Get transaction statistics
exports.getTransactionStats = async (req, res) => {
  try {
    const { riderId, period = 'all' } = req.query;
    
    console.log('📊 [getTransactionStats] RiderId:', riderId, 'Period:', period);
    
    if (!riderId) return res.status(400).json({ message: 'riderId required' });
    
    let dateFilter = {};
    const now = new Date();
    
    if (period === 'today') {
      dateFilter = {
        createdAt: {
          $gte: new Date(now.setHours(0, 0, 0, 0)),
          $lte: new Date(now.setHours(23, 59, 59, 999))
        }
      };
    } else if (period === 'week') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      dateFilter = { createdAt: { $gte: weekAgo } };
    } else if (period === 'month') {
      const monthAgo = new Date();
      monthAgo.setMonth(monthAgo.getMonth() - 1);
      dateFilter = { createdAt: { $gte: monthAgo } };
    }
    
    // Convert riderId to ObjectId if it's a valid string
    let userIdQuery;
    try {
      userIdQuery = mongoose.Types.ObjectId.isValid(riderId) 
        ? new mongoose.Types.ObjectId(riderId) 
        : riderId;
    } catch (err) {
      userIdQuery = riderId;
    }

    const stats = await Transaction.aggregate([
      {
        $match: {
          userId: userIdQuery,
          ...dateFilter
        }
      },
      {
        $group: {
          _id: '$category',
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      }
    ]);
    
    // Calculate totals by type (don't filter by status to include all transactions)
    const earnings = await Transaction.aggregate([
      {
        $match: {
          userId: userIdQuery,
          type: 'credit',
          ...dateFilter
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' }
        }
      }
    ]);
    
    const deductions = await Transaction.aggregate([
      {
        $match: {
          userId: userIdQuery,
          type: 'debit',
          ...dateFilter
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' }
        }
      }
    ]);
    
    const totalEarnings = earnings[0]?.total || 0;
    const totalDeductions = deductions[0]?.total || 0;
    const netAmount = totalEarnings - totalDeductions;

    console.log('📊 [getTransactionStats] Results:', {
      totalEarnings,
      totalDeductions,
      netAmount,
      statsCount: stats.length
    });

    res.json({
      period,
      categoryBreakdown: stats,
      totalEarnings,
      totalDeductions,
      netAmount
    });
  } catch (err) {
    console.error('❌ [getTransactionStats] Error:', err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
