const mongoose = require('mongoose');
const Rider = require('./models/RiderSchema');
require('dotenv').config();

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ridodrop';

async function getAllRiderReferralCodes() {
  try {
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000
    });
    
    console.log('✅ Connected to MongoDB\n');
    
    // Find all riders/partners
    const riders = await Rider.find({})
    .select('name phone referralCode riderId city vehicleType vehicleSubType status documentStatus createdAt')
    .sort({ createdAt: -1 })
    .lean();
    
    console.log('📊 All Partner/Rider Referral Codes');
    console.log('='.repeat(80));
    console.log(`Total Partners: ${riders.length}\n`);
    
    if (riders.length === 0) {
      console.log('❌ No riders found in the database');
    } else {
      riders.forEach((rider, index) => {
        console.log(`${index + 1}. 👤 ${rider.name || 'N/A'}`);
        console.log(`   📱 Phone: ${rider.phone}`);
        console.log(`   🎁 REFERRAL CODE: ${rider.referralCode || '⚠️  NOT GENERATED'}`);
        console.log(`   🆔 Rider ID: ${rider.riderId || 'N/A'}`);
        console.log(`   🏙️  City: ${rider.city || 'N/A'}`);
        console.log(`   🚗 Vehicle: ${rider.vehicleType || 'N/A'} ${rider.vehicleSubType ? `(${rider.vehicleSubType})` : ''}`);
        console.log(`   📄 Status: ${rider.status || 'N/A'} | Doc: ${rider.documentStatus || 'N/A'}`);
        console.log(`   📅 Joined: ${rider.createdAt ? new Date(rider.createdAt).toLocaleDateString() : 'N/A'}`);
        console.log('   ' + '-'.repeat(76));
      });
      
      // Count riders with and without referral codes
      const withCode = riders.filter(r => r.referralCode).length;
      const withoutCode = riders.length - withCode;
      
      console.log('\n📈 Summary:');
      console.log(`   ✅ With Referral Code: ${withCode}`);
      console.log(`   ⚠️  Without Referral Code: ${withoutCode}`);
      
      // Group by vehicle type
      const byVehicle = riders.reduce((acc, r) => {
        const type = r.vehicleType || 'Unknown';
        acc[type] = (acc[type] || 0) + 1;
        return acc;
      }, {});
      
      console.log('\n🚗 By Vehicle Type:');
      Object.entries(byVehicle).forEach(([type, count]) => {
        console.log(`   ${type}: ${count}`);
      });
      
      console.log('='.repeat(80) + '\n');
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.name === 'MongooseServerSelectionError') {
      console.error('💡 Tip: Make sure MongoDB is running and the connection string is correct');
    }
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
    process.exit(0);
  }
}

getAllRiderReferralCodes();
