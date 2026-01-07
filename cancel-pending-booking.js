const mongoose = require('mongoose');
const Booking = require('./models/Booking');

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ridodrop';

async function cancelPendingBooking() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('🔍 Finding pending booking...\n');
    
    const booking = await Booking.findOne({ 
      _id: '695e24f188d7aa06a2755d7c'
    });
    
    if (!booking) {
      console.log('❌ Booking not found');
      process.exit(1);
    }
    
    console.log('Found booking:');
    console.log('  ID:', booking._id);
    console.log('  Status:', booking.status);
    console.log('  Price: ₹' + booking.price);
    console.log('');
    
    if (booking.status === 'cancelled') {
      console.log('⚠️  Booking is already cancelled');
      process.exit(0);
    }
    
    // Cancel the booking
    booking.status = 'cancelled';
    booking.bookingStatus = 'cancelled';
    booking.cancelledAt = new Date();
    booking.cancelledBy = 'system';
    booking.cancellationReason = 'Testing split payment feature';
    
    await booking.save();
    
    console.log('✅ Booking cancelled successfully!');
    console.log('   Booking ID:', booking._id);
    console.log('   New Status:', booking.status);
    console.log('');
    
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
}

cancelPendingBooking();
