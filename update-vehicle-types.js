const mongoose = require('mongoose');
require('dotenv').config();

mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB\n');
    
    const DynamicPricing = require('./models/DynamicPricing');
    
    console.log('🔄 UPDATING VEHICLE TYPES IN DYNAMIC PRICING...\n');
    
    // 1. Update existing "2W" - Remove "Standard" from displayName
    const update2W = await DynamicPricing.findOneAndUpdate(
      { vehicleType: '2W' },
      { 
        $set: { 
          displayName: '2-Wheeler (Scooter)',
          category: '2W',
          subType: 'Scooter'
        }
      },
      { new: true }
    );
    console.log('✅ Updated 2W (Scooter):', update2W ? 'Success' : 'Not found');
    
    // 2. Keep "2W-Bikes" as is
    const update2WBikes = await DynamicPricing.findOne({ vehicleType: '2W-Bikes' });
    console.log('✅ 2W-Bikes exists:', update2WBikes ? 'Yes' : 'No');
    
    // 3. Update existing "3W" - Remove "Standard" from displayName
    const update3W = await DynamicPricing.findOneAndUpdate(
      { vehicleType: '3W' },
      { 
        $set: { 
          displayName: '3-Wheeler',
          category: '3W',
          subType: 'Standard'
        }
      },
      { new: true }
    );
    console.log('✅ Updated 3W:', update3W ? 'Success' : 'Not found');
    
    // 4. Update existing "Mini-Truck"
    const updateMiniTruck = await DynamicPricing.findOneAndUpdate(
      { vehicleType: 'Mini-Truck' },
      { 
        $set: { 
          displayName: 'Mini Truck (7ft/9ft/10ft)',
          category: 'Mini-Truck',
          subType: 'Standard'
        }
      },
      { new: true }
    );
    console.log('✅ Updated Mini-Truck:', updateMiniTruck ? 'Success' : 'Not found');
    
    // 5. Update existing "Tempo"
    const updateTempo = await DynamicPricing.findOneAndUpdate(
      { vehicleType: 'Tempo' },
      { 
        $set: { 
          displayName: 'Tempo (14ft/17ft)',
          category: 'Tempo',
          subType: 'Standard'
        }
      },
      { new: true }
    );
    console.log('✅ Updated Tempo:', updateTempo ? 'Success' : 'Not found');
    
    console.log('\n�� FINAL VEHICLE TYPES:\n');
    const allPricing = await DynamicPricing.find({}).select('vehicleType category subType displayName baseFare sortOrder');
    
    allPricing
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
      .forEach(p => {
        console.log(`${p.vehicleType.padEnd(15)} | ${p.category.padEnd(12)} | ${p.displayName.padEnd(30)} | ₹${p.baseFare?.default || p.baseFare}`);
      });
    
    mongoose.connection.close();
    process.exit(0);
  })
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
