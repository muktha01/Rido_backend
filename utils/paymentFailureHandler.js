/**
 * Payment Failure Handler
 * 
 * This utility handles payment failures and automatic refunds
 * for wallet payments that fail after deduction
 */

const handlePaymentFailure = async (bookingId, failureReason = 'Payment processing failed') => {
  try {
    console.log(`\n⚠️ [PAYMENT FAILURE] Handling failed payment for booking: ${bookingId}`);
    console.log(`   Reason: ${failureReason}`);
    
    const Booking = require('../models/Booking');
    const User = require('../models/User');
    const Transaction = require('../models/Transaction');
    
    // Find booking
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      console.error('   ❌ Booking not found');
      return { success: false, message: 'Booking not found' };
    }
    
    // Check if wallet payment
    if (booking.paymentMethod !== 'wallet') {
      console.log('   ℹ️ Not a wallet payment - no refund needed');
      booking.paymentStatus = 'failed';
      await booking.save();
      return { success: true, message: 'Payment status updated to failed', refunded: false };
    }
    
    // Check if wallet was deducted
    if (!booking.walletDeductedAtCreation) {
      console.log('   ℹ️ Wallet was never deducted - no refund needed');
      booking.paymentStatus = 'failed';
      await booking.save();
      return { success: true, message: 'Payment status updated to failed', refunded: false };
    }
    
    // Check if already refunded
    if (booking.paymentStatus === 'refunded') {
      console.log('   ⚠️ Payment already refunded');
      return { success: false, message: 'Payment already refunded' };
    }
    
    // Find customer
    const customer = await User.findOne({
      $or: [
        { _id: booking.userId },
        { customerId: booking.userId },
        { phone: booking.userId }
      ]
    });
    
    if (!customer) {
      console.error('   ❌ Customer not found');
      return { success: false, message: 'Customer not found' };
    }
    
    const refundAmount = parseFloat(booking.price || booking.amountPay || 0);
    const openingBalance = customer.walletBalance || 0;
    
    // Credit refund to wallet
    customer.walletBalance = (customer.walletBalance || 0) + refundAmount;
    await customer.save();
    
    // Create refund transaction
    const transaction = await Transaction.create({
      userId: customer._id,
      amount: refundAmount,
      type: 'credit',
      category: 'refund',
      status: 'completed',
      bookingId: booking._id,
      description: `Auto-refund: Payment failed - ${failureReason} - Booking #${booking.bookingId || booking._id.toString().slice(-6)}`,
      metadata: {
        reason: failureReason,
        failureType: 'PAYMENT_PROCESSING_FAILED',
        processedAt: new Date()
      },
      openingBalance: openingBalance,
      closingBalance: customer.walletBalance
    });
    
    // Update booking status
    booking.status = 'cancelled';
    booking.bookingStatus = 'Cancelled';
    booking.cancelledBy = 'system';
    booking.cancellationReason = `Payment failed: ${failureReason}`;
    booking.cancelledAt = new Date();
    booking.paymentStatus = 'failed'; // Mark as failed, not refunded
    await booking.save();
    
    console.log(`   ✅ Refund processed successfully!`);
    console.log(`   Customer: ${customer.customerId || customer.phone}`);
    console.log(`   Amount: ₹${refundAmount}`);
    console.log(`   Previous balance: ₹${openingBalance}`);
    console.log(`   New balance: ₹${customer.walletBalance}`);
    
    return {
      success: true,
      message: 'Payment failure handled and refund processed',
      refunded: true,
      refund: {
        amount: refundAmount,
        transactionId: transaction._id,
        customerId: customer.customerId || customer._id,
        previousBalance: openingBalance,
        newBalance: customer.walletBalance
      }
    };
    
  } catch (error) {
    console.error('❌ [PAYMENT FAILURE] Error:', error);
    return {
      success: false,
      message: 'Error handling payment failure',
      error: error.message
    };
  }
};

/**
 * Mark payment as failed and trigger refund if applicable
 */
const markPaymentAsFailed = async (req, res) => {
  try {
    const { bookingId, reason } = req.body;
    
    if (!bookingId) {
      return res.status(400).json({
        success: false,
        message: 'bookingId is required'
      });
    }
    
    const result = await handlePaymentFailure(bookingId, reason);
    
    if (result.success) {
      return res.json(result);
    } else {
      return res.status(400).json(result);
    }
    
  } catch (error) {
    console.error('Error in markPaymentAsFailed:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing payment failure',
      error: error.message
    });
  }
};

module.exports = {
  handlePaymentFailure,
  markPaymentAsFailed
};
