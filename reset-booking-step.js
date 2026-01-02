const mongoose = require('mongoose');
require('dotenv').config();

const BOOKING_ID = '694a652c164898a4a6dda8d6'; // The booking from your logs

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const Booking = require('./models/Booking');
  
  console.log('🔍 Finding booking:', BOOKING_ID);
  
  const booking = await Booking.findById(BOOKING_ID);
  
  if (!booking) {
    console.log('❌ Booking not found');
    await mongoose.connection.close();
    return;
  }
  
  console.log('\n📋 BEFORE RESET:');
  console.log('Current Step:', booking.currentStep);
  console.log('Current Drop Index:', booking.currentDropIndex);
  console.log('Trip State:', booking.tripState);
  console.log('Booking Status:', booking.bookingStatus);
  console.log('Status:', booking.status);
  
  // Reset to initial state (rider just accepted)
  booking.currentStep = '0';
  booking.currentDropIndex = 0;
  booking.tripState = 'pending';
  booking.bookingStatus = 'Ongoing';
  booking.status = 'accepted';
  
  // Clear any pickup/drop timestamps that might exist
  booking.pickedUpAt = undefined;
  booking.droppedAt = undefined;
  
  await booking.save();
  
  console.log('\n✅ AFTER RESET:');
  console.log('Current Step:', booking.currentStep);
  console.log('Current Drop Index:', booking.currentDropIndex);
  console.log('Trip State:', booking.tripState);
  console.log('Booking Status:', booking.bookingStatus);
  console.log('Status:', booking.status);
  
  console.log('\n🎯 Booking reset complete! Now test the swipe in OrderDetailsScreen.');
  
  await mongoose.connection.close();
  process.exit(0);
}).catch(err => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
