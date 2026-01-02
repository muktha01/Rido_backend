const mongoose = require('mongoose');
require('dotenv').config();

mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB\n');
    
    const DynamicPricing = require('./models/DynamicPricing');
    
    console.log('🔄 UPDATING DYNAMIC PRICING - REMOVING STANDARD SUBTYPES...\n');
    
    // Update 3W - change subType from "Standard" to "3W"
    const update3W = await DynamicPricing.findOneAndUpdate(
      { vehicleType: '3W' },
      { 
        $set: { 
          subType: '3W',
          displayName: '3-Wheeler'
        }
      },
      { new: true }
    );
    console.log('✅ Updated 3W:', update3W ? `subType: ${update3W.subType}` : 'Not found');
    
    // Update Mini-Truck - change subType from "Standard" to "Mini-Truck"
    const updateMiniTruck = await DynamicPricing.findOneAndUpdate(
      { vehicleType: 'Mini-Truck' },
      { 
        $set: { 
          subType: 'Mini-Truck',
          displayName: 'Mini Truck (7ft/9ft/10ft)'
        }
      },
      { new: true }
    );
    console.log('✅ Updated Mini-Truck:', updateMiniTruck ? `subType: ${updateMiniTruck.subType}` : 'Not found');
    
    // Update Tempo - change subType from "Standard" to "Tempo"
    const updateTempo = await DynamicPricing.findOneAndUpdate(
      { vehicleType: 'Tempo' },
      { 
        $set: { 
          subType: 'Tempo',
          displayName: 'Tempo (14ft/17ft)'
        }
      },
      { new: true }
    );
    console.log('✅ Updated Tempo:', updateTempo ? `subType: ${updateTempo.subType}` : 'Not found');
    
    console.log('\n📊 FINAL DYNAMIC PRICING CONFIGURATION:\n');
    console.log('='.repeat(100));
    console.log('vehicleType     | category        | subType         | displayName                    | baseFare');
    console.log('='.repeat(100));
    
    const allPricing = await DynamicPricing.find({}).select('vehicleType category subType displayName baseFare sortOrder');
    
    allPricing
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
      .forEach(p => {
        const baseFare = p.baseFare?.default || p.baseFare;
        console.log(`${p.vehicleType.padEnd(15)} | ${p.category.padEnd(15)} | ${p.subType.padEnd(15)} | ${p.displayName.padEnd(30)} | ₹${baseFare}`);
      });
    
    console.log('='.repeat(100));
    console.log('\n✅ All "Standard" subtypes removed and replaced with actual vehicle type names');
    
    mongoose.connection.close();
    process.exit(0);
  })
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
