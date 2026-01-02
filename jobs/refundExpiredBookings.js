/**
 * Scheduled Job: Auto-refund Expired Bookings
 * 
 * This job runs periodically to find and refund bookings that:
 * 1. Are stuck in 'pending' or 'accepted' status for more than 24 hours
 * 2. Were paid via wallet
 * 3. Have not been refunded yet
 * 
 * Schedule: Runs every hour
 */

const mongoose = require('mongoose');

const refundExpiredBookings = async () => {
  try {
    console.log('\n🔍 [REFUND JOB] Checking for expired bookings...');
    
    const Booking = require('../models/Booking');
    const User = require('../models/User');
    const Transaction = require('../models/Transaction');
    
    // Find bookings that are:
    // - More than 24 hours old
    // - Still in pending or accepted status
    // - Paid via wallet
    // - Payment status is 'completed' (not refunded)
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    const expiredBookings = await Booking.find({
      createdAt: { $lt: twentyFourHoursAgo },
      status: { $in: ['pending', 'accepted'] },
      paymentMethod: 'wallet',
      paymentStatus: 'completed',
      walletDeductedAtCreation: true,
      // Not already cancelled
      bookingStatus: { $ne: 'Cancelled' }
    });
    
    console.log(`📊 Found ${expiredBookings.length} expired booking(s) to process`);
    
    if (expiredBookings.length === 0) {
      return;
    }
    
    let successCount = 0;
    let failCount = 0;
    
    for (const booking of expiredBookings) {
      try {
        console.log(`\n💰 Processing refund for booking: ${booking._id}`);
        console.log(`   Status: ${booking.status}`);
        console.log(`   Created: ${booking.createdAt}`);
        console.log(`   Amount: ₹${booking.price || booking.amountPay}`);
        
        // Find customer
        const customer = await User.findOne({
          $or: [
            { _id: booking.userId },
            { customerId: booking.userId },
            { phone: booking.userId }
          ]
        });
        
        if (!customer) {
          console.error(`   ❌ Customer not found for userId: ${booking.userId}`);
          failCount++;
          continue;
        }
        
        const refundAmount = parseFloat(booking.price || booking.amountPay || 0);
        const openingBalance = customer.walletBalance || 0;
        
        // Credit refund to customer wallet
        customer.walletBalance = (customer.walletBalance || 0) + refundAmount;
        await customer.save();
        
        // Create refund transaction
        await Transaction.create({
          userId: customer._id,
          amount: refundAmount,
          type: 'credit',
          category: 'refund',
          status: 'completed',
          bookingId: booking._id,
          description: `Auto-refund: Booking expired (${booking.status} for >24hrs) - Booking #${booking.bookingId || booking._id.toString().slice(-6)}`,
          metadata: {
            reason: 'BOOKING_EXPIRED',
            originalStatus: booking.status,
            hoursElapsed: Math.floor((Date.now() - booking.createdAt.getTime()) / (1000 * 60 * 60))
          },
          openingBalance: openingBalance,
          closingBalance: customer.walletBalance
        });
        
        // Update booking status
        booking.status = 'cancelled';
        booking.bookingStatus = 'Cancelled';
        booking.cancelledBy = 'system';
        booking.cancellationReason = `Auto-cancelled: Stuck in ${booking.status} status for more than 24 hours - Wallet refunded`;
        booking.cancelledAt = new Date();
        booking.paymentStatus = 'refunded';
        await booking.save();
        
        console.log(`   ✅ Refund processed successfully!`);
        console.log(`   ₹${refundAmount} credited to ${customer.customerId || customer.phone}`);
        console.log(`   New balance: ₹${customer.walletBalance}`);
        
        successCount++;
        
        // TODO: Send push notification to customer about refund
        
      } catch (error) {
        console.error(`   ❌ Error processing refund for booking ${booking._id}:`, error.message);
        failCount++;
      }
    }
    
    console.log(`\n✅ [REFUND JOB] Completed!`);
    console.log(`   Success: ${successCount}`);
    console.log(`   Failed: ${failCount}`);
    console.log(`   Total: ${expiredBookings.length}\n`);
    
  } catch (error) {
    console.error('❌ [REFUND JOB] Fatal error:', error);
  }
};

module.exports = refundExpiredBookings;
