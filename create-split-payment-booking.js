const mongoose = require('mongoose');
const User = require('./models/User');
const Rider = require('./models/RiderSchema');
const Booking = require('./models/Booking');

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ridodrop';

async function createSplitPaymentBooking() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB\n');

    // Get customer
    const customer = await User.findOne({ phone: '7095911484' });
    if (!customer) {
      console.log('❌ Customer not found');
      process.exit(1);
    }

    // Get rider
    const rider = await Rider.findOne({ phone: '8888277176' });
    if (!rider) {
      console.log('❌ Rider not found');
      process.exit(1);
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📊 BEFORE BOOKING');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('👤 Customer:', customer.name, '(' + customer.phone + ')');
    console.log('💰 Customer Wallet: ₹' + (customer.walletBalance || 0));
    console.log('\n🏍️  Rider:', rider.name, '(' + rider.phone + ')');
    console.log('💰 Rider Wallet: ₹' + (rider.walletBalance || 0));
    console.log('🚗 Vehicle Type:', rider.vehicleType);

    // Ensure customer has some wallet balance for split payment
    const currentBalance = customer.walletBalance || 0;
    if (currentBalance < 30) {
      console.log('\n⚠️  Adding ₹50 to customer wallet for testing...');
      customer.walletBalance = 50;
      await customer.save();
      console.log('✅ Customer wallet updated to ₹50');
    }

    // Create booking with split payment
    const totalPrice = 100; // ₹100 total
    const walletAmount = Math.min(customer.walletBalance, 50); // Use ₹50 from wallet
    const remainingAmount = totalPrice - walletAmount; // ₹50 remaining (cash)

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📝 CREATING BOOKING WITH SPLIT PAYMENT');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('💵 Total Price: ₹' + totalPrice);
    console.log('💳 Wallet Amount: ₹' + walletAmount);
    console.log('💰 Cash Amount: ₹' + remainingAmount);
    console.log('📊 Platform Fee (8%): ₹' + Math.round(totalPrice * 0.08));

    // Deduct wallet amount from customer
    const openingBalance = customer.walletBalance;
    customer.walletBalance -= walletAmount;
    await customer.save();

    console.log('\n✅ Wallet deducted from customer');
    console.log('   Previous: ₹' + openingBalance);
    console.log('   Deducted: ₹' + walletAmount);
    console.log('   New Balance: ₹' + customer.walletBalance);

    // Create booking
    const vehicleTypeNormalized = rider.vehicleType.includes('2W') ? '2W' : 
                                    rider.vehicleType.includes('3W') ? '3W' : 'Truck';
    
    const booking = new Booking({
      userId: customer._id,
      customerId: customer.customerId || customer._id,
      fromAddress: {
        address: 'Test Pickup Location, Bangalore',
        latitude: 12.9716,
        longitude: 77.5946,
        receiverName: customer.name,
        receiverMobile: customer.phone
      },
      dropLocation: [{
        address: 'Test Drop Location, Bangalore',
        Address: 'Test Drop Location, Bangalore',
        Address1: 'Test Drop Location, Bangalore',
        latitude: 12.9352,
        longitude: 77.6245,
        ReciversName: 'Test Receiver',
        ReciversMobileNum: '9999999999',
        pincode: '560001'
      }],
      vehicleType: vehicleTypeNormalized, // Use normalized value (2W, 3W, or Truck)
      vehicleSubType: rider.vehicleSubType || null,
      vehicleName: rider.vehicleType.trim(), // Store original name
      price: totalPrice,
      amountPay: totalPrice,
      payFrom: 'wallet', // Set as wallet since we're using wallet payment
      paymentMethod: 'wallet',
      status: 'pending',
      bookingStatus: 'pending',
      currentStep: '0',
      cashCollected: false,
      
      // Wallet split payment details
      walletDeductedAtCreation: true,
      walletAmountUsed: walletAmount,
      remainingAmountToPay: remainingAmount,
      partialWalletPayment: true,
      paymentStatus: 'pending', // Use pending instead of partial
      
      // Fee breakdown
      feeBreakdown: {
        platformFee: Math.round(totalPrice * 0.08),
        platformFeePercentage: 8,
        gstAmount: 0,
        riderEarnings: totalPrice - Math.round(totalPrice * 0.08),
        vehicleTypeUsed: vehicleTypeNormalized
      },
      
      goodsType: 'Furniture',
      distance: '5.2 km',
      duration: '15 mins',
      baseFare: '60',
      additionalCharges: '40',
      discount: '0',
      quickFee: 0
    });

    await booking.save();

    console.log('\n✅ Booking created successfully!');
    console.log('🆔 Booking ID:', booking._id);
    console.log('📍 Status:', booking.status);
    console.log('💳 Payment Status:', booking.paymentStatus);

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📱 BOOKING DETAILS');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Pickup:', booking.fromAddress.address);
    console.log('Drop:', booking.dropLocation[0].address);
    console.log('Vehicle:', booking.vehicleType, '(' + booking.vehicleName + ')');
    console.log('Total Price: ₹' + booking.price);
    console.log('Wallet Used: ₹' + walletAmount);
    console.log('Cash to Collect: ₹' + remainingAmount);
    console.log('Partial Payment: ' + (booking.partialWalletPayment ? 'YES' : 'NO'));

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('💰 RIDER EARNINGS BREAKDOWN');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('From Wallet (100%): ₹' + walletAmount);
    console.log('From Cash (92%): ₹' + Math.round(remainingAmount * 0.92));
    console.log('Total Rider Earnings: ₹' + (walletAmount + Math.round(remainingAmount * 0.92)));
    console.log('Platform Fee: ₹' + Math.round(remainingAmount * 0.08) + ' (only on cash portion)');

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📋 NEXT STEPS');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('1. Rider ' + rider.phone + ' can accept this booking');
    console.log('2. Complete the ride to see split payment in action');
    console.log('3. Rider will receive:');
    console.log('   - ₹' + walletAmount + ' from wallet (no platform fee)');
    console.log('   - ₹' + Math.round(remainingAmount * 0.92) + ' from cash (after platform fee)');
    console.log('   - Total: ₹' + (walletAmount + Math.round(remainingAmount * 0.92)));

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
    await mongoose.disconnect();
    process.exit(1);
  }
}

createSplitPaymentBooking();
