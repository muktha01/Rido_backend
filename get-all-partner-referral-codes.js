const mongoose = require('mongoose');
const User = require('./models/User');
require('dotenv').config();

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ridodrop';

async function getAllPartnerReferralCodes() {
  try {
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000
    });
    
    console.log('✅ Connected to MongoDB\n');
    
    // Find all users with role 'rider' (partners/drivers)
    const partners = await User.find({ 
      role: 'rider' 
    })
    .select('name phone referralCode driverId city vehicleType createdAt')
    .sort({ createdAt: -1 })
    .lean();
    
    console.log('📊 All Partner Referral Codes');
    console.log('='.repeat(80));
    console.log(`Total Partners: ${partners.length}\n`);
    
    if (partners.length === 0) {
      console.log('❌ No partners found in the database');
    } else {
      partners.forEach((partner, index) => {
        console.log(`${index + 1}. 👤 ${partner.name || 'N/A'}`);
        console.log(`   📱 Phone: ${partner.phone}`);
        console.log(`   🎁 Referral Code: ${partner.referralCode || '⚠️  NOT GENERATED'}`);
        console.log(`   🆔 Driver ID: ${partner.driverId || 'N/A'}`);
        console.log(`   🏙️  City: ${partner.city || 'N/A'}`);
        console.log(`   🚗 Vehicle: ${partner.vehicleType || 'N/A'}`);
        console.log(`   📅 Joined: ${partner.createdAt ? new Date(partner.createdAt).toLocaleDateString() : 'N/A'}`);
        console.log('   ' + '-'.repeat(76));
      });
      
      // Count partners with and without referral codes
      const withCode = partners.filter(p => p.referralCode).length;
      const withoutCode = partners.length - withCode;
      
      console.log('\n📈 Summary:');
      console.log(`   ✅ With Referral Code: ${withCode}`);
      console.log(`   ⚠️  Without Referral Code: ${withoutCode}`);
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

getAllPartnerReferralCodes();
