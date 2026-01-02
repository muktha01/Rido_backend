const mongoose = require('mongoose');
require('dotenv').config();

const completeRiderBooking = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb+srv://muktha:muktha@cluster0.t6jze.mongodb.net/Ridodrop');
    console.log('✅ Connected to MongoDB');
    
    const Booking = require('./models/Booking');
    const Rider = require('./models/RiderSchema');
    
    // Find rider first
    const rider = await Rider.findOne({
      $or: [
        { phone: '6699669966' },
        { customerId: '6699669966' }
      ]
    });
    
    if (!rider) {
      console.log('❌ Rider not found with phone 6699669966');
      process.exit(0);
    }
    
    console.log('✅ Found rider:', {
      id: rider._id,
      name: rider.name,
      phone: rider.phone,
      customerId: rider.customerId
    });
    
    // Find ongoing booking for this rider
    const booking = await Booking.findOne({
      rider: rider._id,
      status: { $in: ['accepted', 'in_progress', 'arrived', 'pickup_completed'] },
      bookingStatus: { $nin: ['Completed', 'Cancelled'] }
    }).populate('userId', 'name phone customerId');
    
    if (!booking) {
      console.log('❌ No ongoing booking found for this rider');
      process.exit(0);
    }
    
    console.log('📋 Found ongoing booking:', {
      bookingId: booking._id,
      status: booking.status,
      bookingStatus: booking.bookingStatus,
      customerName: booking.userId?.name,
      customerPhone: booking.userId?.phone,
      vehicleType: booking.vehicleType,
      price: booking.price,
      quickFee: booking.quickFee,
      paymentMethod: booking.paymentMethod,
      currentStep: booking.currentStep
    });
    
    // Complete the booking
    booking.status = 'completed';
    booking.bookingStatus = 'Completed';
    booking.currentStep = booking.dropLocation?.length || '1'; // Set to last step
    booking.completedAt = new Date();
    
    await booking.save();
    
    console.log('✅ Booking completed successfully!');
    console.log('📊 Final details:', {
      bookingId: booking._id,
      status: booking.status,
      bookingStatus: booking.bookingStatus,
      completedAt: booking.completedAt,
      totalAmount: booking.price,
      quickFee: booking.quickFee
    });
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
};

completeRiderBooking();
