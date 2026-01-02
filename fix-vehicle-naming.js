const mongoose = require('mongoose');
const DynamicPricing = require('./models/DynamicPricing');
const Rider = require('./models/RiderSchema');

mongoose.connect('mongodb+srv://muktharsayyad9945:8nVB6CLDX4KGZuRE@ridoo.0ugih.mongodb.net/Ridodrop?retryWrites=true&w=majority&appName=Ridoo')
  .then(async () => {
    console.log('✅ Connected to MongoDB\n');
    
    console.log('🔍 STEP 1: Checking current vehicle types in DynamicPricing...\n');
    const vehicleTypes = await DynamicPricing.find({ isActive: true })
      .select('vehicleType category subType displayName')
      .lean();
    
    console.log('Current Vehicle Types:');
    vehicleTypes.forEach(vt => {
      console.log(`  "${vt.vehicleType}" -> Category: ${vt.category}, SubType: ${vt.subType}`);
    });
    
    console.log('\n🔍 STEP 2: Checking rider subtypes...\n');
    const riders = await Rider.find({ vehicleSubType: { $exists: true, $ne: null } })
      .select('phone vehicleType vehicleSubType')
      .lean();
    
    console.log('Current Rider SubTypes:');
    const riderSubTypes = new Set();
    riders.forEach(r => {
      riderSubTypes.add(r.vehicleSubType);
      console.log(`  ${r.phone}: vehicleType="${r.vehicleType}" vehicleSubType="${r.vehicleSubType}"`);
    });
    
    console.log('\n📋 STEP 3: Creating mapping for fixes...\n');
    
    // Fix trailing spaces in DynamicPricing vehicleType field
    const fixes = [];
    
    for (const vt of vehicleTypes) {
      const trimmedVehicleType = vt.vehicleType.trim();
      const trimmedSubType = vt.subType.trim();
      
      if (vt.vehicleType !== trimmedVehicleType || vt.subType !== trimmedSubType) {
        fixes.push({
          old: vt.vehicleType,
          new: trimmedVehicleType,
          subType: trimmedSubType
        });
        console.log(`  Will fix: "${vt.vehicleType}" -> "${trimmedVehicleType}"`);
      }
    }
    
    if (fixes.length === 0) {
      console.log('  ✅ No trailing spaces found in DynamicPricing!');
    } else {
      console.log(`\n🔧 STEP 4: Fixing ${fixes.length} vehicle types...\n`);
      
      for (const fix of fixes) {
        const result = await DynamicPricing.updateOne(
          { vehicleType: fix.old },
          { 
            $set: { 
              vehicleType: fix.new,
              subType: fix.subType
            } 
          }
        );
        console.log(`  ✅ Updated "${fix.old}" -> "${fix.new}" (${result.modifiedCount} modified)`);
      }
    }
    
    // Now fix the specific "2W-Bikes" -> "2W-Bike" issue
    console.log('\n🔧 STEP 5: Standardizing 2W-Bikes -> 2W-Bike...\n');
    
    const bikesEntry = await DynamicPricing.findOne({ vehicleType: '2W-Bikes' });
    if (bikesEntry) {
      const updateResult = await DynamicPricing.updateOne(
        { vehicleType: '2W-Bikes' },
        { 
          $set: { 
            vehicleType: '2W-Bike',
            subType: 'Bike',
            displayName: '2-Wheeler (Bike)'
          } 
        }
      );
      console.log(`  ✅ Changed "2W-Bikes" -> "2W-Bike" (${updateResult.modifiedCount} modified)`);
      
      // Update riders who have "2W-Bikes" in vehicleType to "2W-Bike" in vehicleSubType  
      const riderUpdateResult = await Rider.updateMany(
        { vehicleType: '2W-Bikes' },
        { 
          $set: { 
            vehicleType: '2W-Bikes',  // Keep vehicleType as is (category)
            vehicleSubType: '2W-Bike' // Use consistent subtype
          } 
        }
      );
      console.log(`  ✅ Updated ${riderUpdateResult.modifiedCount} riders to use "2W-Bike" subtype`);
    } else {
      const bikesSpaceEntry = await DynamicPricing.findOne({ vehicleType: '2W-Bikes ' });
      if (bikesSpaceEntry) {
        const updateResult = await DynamicPricing.updateOne(
          { vehicleType: '2W-Bikes ' },
          { 
            $set: { 
              vehicleType: '2W-Bike',
              subType: 'Bike',
              displayName: '2-Wheeler (Bike)'
            } 
          }
        );
        console.log(`  ✅ Changed "2W-Bikes " -> "2W-Bike" (${updateResult.modifiedCount} modified)`);
      } else {
        console.log('  ⚠️  No "2W-Bikes" entry found in DynamicPricing');
      }
    }
    
    console.log('\n✅ STEP 6: Verification - Current state:\n');
    
    const updatedVehicleTypes = await DynamicPricing.find({ isActive: true, category: '2W' })
      .select('vehicleType category subType displayName')
      .lean();
    
    console.log('Updated 2W Vehicle Types:');
    updatedVehicleTypes.forEach(vt => {
      console.log(`  ID: "${vt.vehicleType}" | SubType: "${vt.subType}" | Display: "${vt.displayName}"`);
    });
    
    const updatedRiders = await Rider.find({ vehicleSubType: { $exists: true, $ne: null } })
      .select('phone vehicleType vehicleSubType')
      .lean();
    
    console.log('\nUpdated Rider SubTypes:');
    updatedRiders.forEach(r => {
      console.log(`  ${r.phone}: vehicleType="${r.vehicleType}" vehicleSubType="${r.vehicleSubType}"`);
    });
    
    console.log('\n' + '═'.repeat(80));
    console.log('🎉 ALL FIXES COMPLETE!');
    console.log('═'.repeat(80));
    console.log('\n💡 Now restart your backend server to apply changes');
    console.log('💡 Test by creating a 2W-Bike booking - it should match the Bike rider\n');
    
    process.exit(0);
  })
  .catch(err => {
    console.error('❌ Error:', err.message);
    process.exit(1);
  });
