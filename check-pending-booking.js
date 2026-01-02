const mongoose = require('mongoose');
const Booking = require('./models/Booking');

mongoose.connect('mongodb+srv://muktharsayyad9945:8nVB6CLDX4KGZuRE@ridoo.0ugih.mongodb.net/Ridodrop?retryWrites=true&w=majority&appName=Ridoo')
  .then(async () => {
    console.log('✅ Connected to MongoDB\n');
    
    // Get the most recent pending booking
    const booking = await Booking.findOne({ 
      status: 'pending',
      bookingStatus: { $nin: ['Completed', 'completed', 'Cancelled', 'cancelled', 'Ongoing', 'In Progress', 'Accepted'] }
    })
    .sort({ createdAt: -1 })
    .select('_id vehicleType vehicleSubType status bookingStatus createdAt pickupLocation.address')
    .lean();
    
    console.log('📋 Most Recent Pending Booking:');
    console.log('═'.repeat(80));
    
    if (!booking) {
      console.log('⚠️  No pending booking found');
    } else {
      console.log('Booking ID:', booking._id);
      console.log('Vehicle Type:', booking.vehicleType);
      console.log('Vehicle SubType:', booking.vehicleSubType || '❌ NOT SET');
      console.log('Status:', booking.status);
      console.log('Booking Status:', booking.bookingStatus);
      console.log('Created:', booking.createdAt);
      console.log('Pickup:', booking.pickupLocation?.address || 'N/A');
    }
    
    console.log('═'.repeat(80));
    process.exit(0);
  })
  .catch(err => {
    console.error('❌ Error:', err.message);
    process.exit(1);
  });
