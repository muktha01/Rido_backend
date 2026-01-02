require('dotenv').config();
const mongoose = require('mongoose');
const Rider = require('./models/RiderSchema');

async function checkRiderSubtypes() {
  try {
    console.log('🔍 Connecting to database...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to database\n');

    // Get all riders
    const allRiders = await Rider.find({}).select('phone name vehicleType vehicleSubType isOnline');
    
    console.log(`📊 Total Riders: ${allRiders.length}\n`);
    
    // Analyze riders
    const ridersWithSubtype = allRiders.filter(r => r.vehicleSubType);
    const ridersWithoutSubtype = allRiders.filter(r => !r.vehicleSubType);
    const onlineRiders = allRiders.filter(r => r.isOnline);
    const onlineWithoutSubtype = onlineRiders.filter(r => !r.isOnline && !r.vehicleSubType);
    
    console.log('📈 Statistics:');
    console.log(`   Riders with vehicleSubType: ${ridersWithSubtype.length}`);
    console.log(`   Riders WITHOUT vehicleSubType: ${ridersWithoutSubtype.length}`);
    console.log(`   Online riders: ${onlineRiders.length}`);
    console.log(`   Online riders WITHOUT subtype: ${onlineWithoutSubtype.length}\n`);
    
    if (ridersWithoutSubtype.length > 0) {
      console.log('⚠️  Riders WITHOUT vehicleSubType (will NOT receive bookings):');
      console.log('─'.repeat(80));
      ridersWithoutSubtype.slice(0, 20).forEach((r, idx) => {
        console.log(`${idx + 1}. Phone: ${r.phone} | Name: ${r.name || 'N/A'} | VehicleType: ${r.vehicleType || 'N/A'} | Online: ${r.isOnline ? 'Yes' : 'No'}`);
      });
      if (ridersWithoutSubtype.length > 20) {
        console.log(`... and ${ridersWithoutSubtype.length - 20} more\n`);
      }
      console.log('\n⚠️  IMPORTANT: These riders need to update their vehicleSubType field!');
      console.log('   They will NOT receive ANY booking requests until it\'s set.\n');
    }
    
    if (ridersWithSubtype.length > 0) {
      console.log('✅ Riders WITH vehicleSubType (sample):');
      console.log('─'.repeat(80));
      ridersWithSubtype.slice(0, 10).forEach((r, idx) => {
        console.log(`${idx + 1}. Phone: ${r.phone} | SubType: ${r.vehicleSubType} | Type: ${r.vehicleType || 'N/A'} | Online: ${r.isOnline ? 'Yes' : 'No'}`);
      });
      console.log('');
    }
    
    // Group by vehicle subtype
    const subtypeGroups = {};
    ridersWithSubtype.forEach(r => {
      if (!subtypeGroups[r.vehicleSubType]) {
        subtypeGroups[r.vehicleSubType] = 0;
      }
      subtypeGroups[r.vehicleSubType]++;
    });
    
    if (Object.keys(subtypeGroups).length > 0) {
      console.log('📊 Riders by Vehicle SubType:');
      console.log('─'.repeat(80));
      Object.entries(subtypeGroups)
        .sort((a, b) => b[1] - a[1])
        .forEach(([subtype, count]) => {
          console.log(`   ${subtype}: ${count} riders`);
        });
      console.log('');
    }

    await mongoose.disconnect();
    console.log('✅ Disconnected from database');
    
  } catch (error) {
    console.error('❌ Error:', error);
    await mongoose.disconnect();
    process.exit(1);
  }
}

checkRiderSubtypes();
