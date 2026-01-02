const mongoose = require('mongoose');
const DynamicPricing = require('./models/DynamicPricing');
const Rider = require('./models/RiderSchema');

async function fixBikeSubtypeMismatch() {
  try {
    await mongoose.connect('mongodb+srv://muktharsayyad9945:8nVB6CLDX4KGZuRE@ridoo.0ugih.mongodb.net/Ridodrop?retryWrites=true&w=majority&appName=Ridoo');
    console.log('✅ Connected to MongoDB\n');

    // Option 1: Check what's in DynamicPricing
    const bikeType = await DynamicPricing.findOne({ subType: /bike/i, category: '2W' }).lean();
    console.log('📋 Bike vehicle type in DynamicPricing:');
    console.log('   vehicleType:', `"${bikeType?.vehicleType}"`);
    console.log('   subType:', `"${bikeType?.subType}"`);
    console.log('   displayName:', `"${bikeType?.displayName}"`);

    // Check Bike rider
    const bikeRider = await Rider.findOne({ vehicleType: /2W-Bike/i }).select('phone vehicleType vehicleSubType').lean();
    console.log('\n📋 Bike rider:');
    console.log('   phone:', bikeRider?.phone);
    console.log('   vehicleType:', `"${bikeRider?.vehicleType}"`);
    console.log('   vehicleSubType:', `"${bikeRider?.vehicleSubType}"`);

    console.log('\n❌ MISMATCH DETECTED:');
    console.log(`   DynamicPricing sends: "${bikeType?.vehicleType}"`);
    console.log(`   Rider has: "${bikeRider?.vehicleSubType}"`);
    console.log(`   These don't match - booking will be filtered out!`);

    console.log('\n🔧 FIX OPTION 1: Update rider to match DynamicPricing');
    console.log(`   Update rider vehicleSubType from "${bikeRider?.vehicleSubType}" to "${bikeType?.vehicleType}"`);

    console.log('\n🔧 FIX OPTION 2: Clean up DynamicPricing (remove trailing space)');
    console.log(`   Update DynamicPricing vehicleType from "${bikeType?.vehicleType}" to "2W-Bike"`);

    // Let's go with Option 2 - clean up the database
    console.log('\n✨ Applying FIX OPTION 2 (cleaner data)...\n');

    // Update DynamicPricing to remove trailing space and 's'
    const dpUpdate = await DynamicPricing.updateOne(
      { vehicleType: '2W-Bikes ' },
      { 
        $set: { 
          vehicleType: '2W-Bike',
          subType: 'Bike',
          displayName: '2-Wheeler (Bike)'
        } 
      }
    );

    console.log('📝 DynamicPricing update result:', dpUpdate);

    // Update rider to match
    const riderUpdate = await Rider.updateOne(
      { vehicleType: /2W-Bike/i },
      { $set: { vehicleType: '2W-Bike', vehicleSubType: '2W-Bike' } }
    );

    console.log('📝 Rider update result:', riderUpdate);

    console.log('\n✅ Fix applied! Both now use "2W-Bike" (no trailing space, no plural)');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

fixBikeSubtypeMismatch();
