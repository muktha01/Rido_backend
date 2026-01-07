const mongoose = require('mongoose');
require('dotenv').config();

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const Booking = require('./models/Booking');
  
  // Get the latest booking
  const booking = await Booking.findOne({ _id: '695ba7f31ab9c82240988fbb' });
  
  if (booking && global.wsServer) {
    console.log('🔄 Re-broadcasting booking:', booking._id);
    await global.wsServer.broadcastNewBooking(booking);
    console.log('✅ Broadcast complete');
  } else if (!booking) {
    console.log('❌ Booking not found');
  } else {
    console.log('❌ WebSocket server not available');
    console.log('💡 This script needs to run within the main app context');
  }
  
  await mongoose.connection.close();
}).catch(err => console.error('Error:', err.message));
