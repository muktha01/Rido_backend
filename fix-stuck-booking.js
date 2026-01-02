const mongoose = require('mongoose');
require('dotenv').config();

const Booking = require('./models/Booking');

async function fixStuckBooking() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost/ridodrop');
    console.log('Connected to database');
    
    const bookingId = '694911f2c5f4d9983bc95540';
    const booking = await Booking.findById(bookingId);
    
    if (!booking) {
      console.log('❌ Booking not found');
      return;
    }
    
    console.log('📋 Current booking status:');
    console.log('Status:', booking.status);
    console.log('Booking Status:', booking.bookingStatus);
    console.log('Pay From:', booking.payFrom);
    console.log('Cash Collected:', booking.cashCollected);
    console.log('Payment Status:', booking.paymentStatus);
    console.log('Current Step:', booking.currentStep);
    
    console.log('\n🔧 Options:');
    console.log('1. Complete booking (if payment was actually collected)');
    console.log('2. Reset to pickup step (to allow payment collection)');
    console.log('3. Mark cash as collected and complete');
    
    const action = process.argv[2];
    
    if (action === 'complete') {
      // Option 1: Complete the booking
      await Booking.findByIdAndUpdate(bookingId, {
        status: 'completed',
        bookingStatus: 'Completed',
        cashCollected: true,
        paymentStatus: 'completed',
        riderEndTime: new Date()
      });
      console.log('✅ Booking completed successfully');
      
    } else if (action === 'reset') {
      // Option 2: Reset to allow proper payment collection
      await Booking.findByIdAndUpdate(bookingId, {
        currentStep: 3, // Reset to "Reached Drop Location" step
        cashCollected: false,
        paymentStatus: 'pending'
      });
      console.log('✅ Booking reset to drop location step');
      
    } else if (action === 'collect') {
      // Option 3: Mark cash as collected and complete
      await Booking.findByIdAndUpdate(bookingId, {
        cashCollected: true,
        paymentStatus: 'completed',
        status: 'completed',
        bookingStatus: 'Completed',
        riderEndTime: new Date()
      });
      console.log('✅ Cash marked as collected and booking completed');
      
    } else {
      console.log('\n🔧 Usage:');
      console.log('node fix-stuck-booking.js complete    - Complete the booking');
      console.log('node fix-stuck-booking.js reset      - Reset to drop location');
      console.log('node fix-stuck-booking.js collect    - Mark collected and complete');
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    process.exit(0);
  }
}

fixStuckBooking();