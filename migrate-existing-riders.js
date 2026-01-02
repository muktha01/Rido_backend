const mongoose = require('mongoose');
require('dotenv').config();

mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB\n');
    
    const Rider = require('./models/RiderSchema');
    
    console.log('🔄 MIGRATING EXISTING RIDERS TO CORRECT FORMAT...\n');
    
    // Find riders with "2wheeler" that need migration
    const ridersToMigrate = await Rider.find({
      vehicleType: '2wheeler',
      vehicleSubType: 'Bike'
    });
    
    console.log(`Found ${ridersToMigrate.length} riders to migrate\n`);
    
    for (const rider of ridersToMigrate) {
      console.log(`📝 Migrating rider: ${rider.phone}`);
      console.log(`   Old: vehicleType="${rider.vehicleType}", vehicleSubType="${rider.vehicleSubType}"`);
      
      await Rider.findByIdAndUpdate(rider._id, {
        $set: { vehicleType: '2W-Bikes' }
      });
      
      console.log(`   New: vehicleType="2W-Bikes"`);
      console.log('   ✅ Migrated successfully\n');
    }
    
    console.log(`✅ Migration complete: ${ridersToMigrate.length} riders updated\n`);
    
    // Verify final state
    console.log('📊 FINAL STATE:\n');
    const allRiders = await Rider.find({}).select('phone vehicleType vehicleSubType');
    
    allRiders.forEach(r => {
      const matches = ['2W', '2W-Bikes', '3W', 'Mini-Truck', 'Tempo'].includes(r.vehicleType);
      const status = matches ? '✅' : '❌';
      console.log(`${status} ${r.phone.padEnd(15)} | vehicleType: ${r.vehicleType}`);
    });
    
    mongoose.connection.close();
    process.exit(0);
  })
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
