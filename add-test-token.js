const mongoose = require('mongoose');
const RiderSchema = require('./models/RiderSchema');
require('dotenv').config();

async function addTestToken() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  // Find an online rider or any rider
  const rider = await RiderSchema.findOne().select('phone name');
  
  if (!rider) {
    console.log('❌ No riders found in database');
    await mongoose.connection.close();
    return;
  }
  
  // Add a valid format test token (for testing the flow)
  const testToken = 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]';
  
  await RiderSchema.findByIdAndUpdate(
    rider._id,
    { expoPushToken: testToken },
    { new: true }
  );
  
  console.log('✅ Test token added to rider:', rider.phone);
  console.log('   Phone:', rider.phone);
  console.log('   Name:', rider.name || 'N/A');
  console.log('   Token:', testToken);
  console.log('\n📝 Note: This is a test token format.');
  console.log('   To test with a REAL device, rider must go online in the new app build.');
  
  await mongoose.connection.close();
}

addTestToken().catch(console.error);
