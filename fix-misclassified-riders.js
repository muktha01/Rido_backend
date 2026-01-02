require('dotenv').config();
const mongoose = require('mongoose');
const Rider = require('./models/RiderSchema');

/**
 * This script fixes riders who were incorrectly set to 2W-Bike when they should be 2W-Scooter
 */

async function fixMisclassifiedRiders() {
  try {
    console.log('🔍 Connecting to database...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to database\n');

    // Find riders where vehicleType contains "Scooter" but vehicleSubType is "2W-Bike"
    const misclassifiedRiders = await Rider.find({
      vehicleType: /scooter/i,  // Case-insensitive match for "scooter"
      vehicleSubType: '2W-Bike'
    }).select('phone name vehicleType vehicleSubType');
    
    console.log(`📊 Found ${misclassifiedRiders.length} misclassified riders (should be Scooter, but set as Bike)\n`);
    
    if (misclassifiedRiders.length === 0) {
      console.log('✅ No misclassified riders found!');
      await mongoose.disconnect();
      return;
    }

    let fixedCount = 0;

    console.log('🔄 Fixing misclassified riders...\n');
    
    for (const rider of misclassifiedRiders) {
      console.log(`🔧 Fixing: ${rider.phone} (${rider.name || 'N/A'}) | ${rider.vehicleType} | Wrong: ${rider.vehicleSubType} → Correct: 2W-Scooter`);
      
      rider.vehicleSubType = '2W-Scooter';
      await rider.save();
      fixedCount++;
    }
    
    console.log('\n' + '═'.repeat(80));
    console.log('📊 Summary:');
    console.log(`   ✅ Fixed: ${fixedCount} riders`);
    console.log('═'.repeat(80));

    await mongoose.disconnect();
    console.log('\n✅ Done! Database disconnected.');
    
  } catch (error) {
    console.error('❌ Error:', error);
    await mongoose.disconnect();
    process.exit(1);
  }
}

fixMisclassifiedRiders();
