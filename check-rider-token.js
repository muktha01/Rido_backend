// Quick script to check if rider has push token
const mongoose = require('mongoose');
const RiderSchema = require('./models/RiderSchema');
require('dotenv').config();

async function checkToken() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const phone = process.argv[2] || '9876543210'; // Change this
  
  const rider = await RiderSchema.findOne({ phone }).select('phone name expoPushToken isOnline');
  
  if (!rider) {
    console.log('❌ Rider not found with phone:', phone);
  } else if (!rider.expoPushToken) {
    console.log('⚠️  Rider found but no push token yet');
    console.log('   Phone:', rider.phone);
    console.log('   Name:', rider.name);
    console.log('   Status:', rider.isOnline ? 'Online' : 'Offline');
    console.log('\n💡 Rider needs to go online in the NEW app version');
  } else {
    console.log('✅ Rider has push token!');
    console.log('   Phone:', rider.phone);
    console.log('   Name:', rider.name);
    console.log('   Status:', rider.isOnline ? 'Online' : 'Offline');
    console.log('   Token:', rider.expoPushToken.substring(0, 40) + '...');
    console.log('\n🎉 Ready to test push notifications!');
  }
  
  await mongoose.connection.close();
}

checkToken().catch(console.error);
