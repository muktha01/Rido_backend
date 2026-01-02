require('dotenv').config();
const mongoose = require('mongoose');
const Rider = require('./models/RiderSchema');
const DynamicPricing = require('./models/DynamicPricing');

/**
 * This script helps set vehicleSubType for riders who don't have it.
 * It fetches vehicle types DYNAMICALLY from the database.
 */

async function updateRiderSubtypes() {
  try {
    console.log('🔍 Connecting to database...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to database\n');

    // Get all active vehicle types from DynamicPricing
    console.log('📥 Fetching vehicle types from database...');
    const vehicleTypes = await DynamicPricing.find({ isActive: true })
      .select('vehicleType category subType displayName')
      .lean();
    
    console.log(`✅ Found ${vehicleTypes.length} active vehicle types in system\n`);
    
    // Build dynamic mapping from database
    const defaultSubTypeMapping = {};
    const vehicleTypesList = [];
    
    vehicleTypes.forEach(vt => {
      // Add exact match mapping
      defaultSubTypeMapping[vt.vehicleType] = vt.vehicleType;
      defaultSubTypeMapping[vt.subType] = vt.vehicleType;
      defaultSubTypeMapping[vt.displayName] = vt.vehicleType;
      
      // Add case-insensitive variants
      defaultSubTypeMapping[vt.vehicleType.toLowerCase()] = vt.vehicleType;
      defaultSubTypeMapping[vt.subType?.toLowerCase()] = vt.vehicleType;
      
      vehicleTypesList.push({
        id: vt.vehicleType,
        category: vt.category,
        subType: vt.subType,
        displayName: vt.displayName
      });
    });
    
    console.log('📋 Available Vehicle Types:');
    vehicleTypesList.forEach(vt => {
      console.log(`   ${vt.id} (${vt.category} - ${vt.displayName})`);
    });
    console.log('');

    // Get riders without vehicleSubType
    const ridersWithoutSubtype = await Rider.find({
      $or: [
        { vehicleSubType: null },
        { vehicleSubType: '' },
        { vehicleSubType: { $exists: false } }
      ]
    }).select('phone name vehicleType vehicleSubType');
    
    console.log(`📊 Found ${ridersWithoutSubtype.length} riders without vehicleSubType\n`);
    
    if (ridersWithoutSubtype.length === 0) {
      console.log('✅ All riders already have vehicleSubType set!');
      await mongoose.disconnect();
      return;
    }

    let updatedCount = 0;
    let skippedCount = 0;

    console.log('🔄 Starting update process...\n');
    
    for (const rider of ridersWithoutSubtype) {
      const vehicleType = rider.vehicleType;
      
      // Try to find a matching subtype from database
      let suggestedSubType = null;
      
      // Direct match (case-insensitive)
      const directMatch = Object.keys(defaultSubTypeMapping).find(
        key => key.toLowerCase() === vehicleType?.toLowerCase()
      );
      if (directMatch) {
        suggestedSubType = defaultSubTypeMapping[directMatch];
      } 
      // Fuzzy match using keywords (priority order matters!)
      else if (vehicleType) {
        const vt = vehicleType.toLowerCase();
        
        // Find the best matching vehicle type from database
        for (const dbVehicle of vehicleTypesList) {
          const vtLower = vt;
          const idLower = dbVehicle.id.toLowerCase();
          const subTypeLower = dbVehicle.subType?.toLowerCase() || '';
          const displayNameLower = dbVehicle.displayName?.toLowerCase() || '';
          
          // Check if rider's vehicleType contains any part of database vehicle type
          if (vtLower.includes(subTypeLower) || 
              vtLower.includes(idLower) || 
              vtLower.includes(displayNameLower) ||
              subTypeLower.includes(vtLower) ||
              displayNameLower.includes(vtLower)) {
            suggestedSubType = dbVehicle.id;
            break;
          }
        }
        
        // Fallback: Check for common keywords if no match found
        if (!suggestedSubType) {
          // Find first match by category keywords
          if (vt.includes('scooter')) {
            // Find any scooter type
            const scooterType = vehicleTypesList.find(v => v.subType?.toLowerCase().includes('scooter'));
            suggestedSubType = scooterType?.id;
          } else if (vt.includes('bike')) {
            // Find any bike type
            const bikeType = vehicleTypesList.find(v => v.subType?.toLowerCase().includes('bike'));
            suggestedSubType = bikeType?.id;
          } else if (vt.includes('auto') || vt.includes('rickshaw') || vt.includes('3w')) {
            // Find any 3W type
            const autoType = vehicleTypesList.find(v => v.category === '3W');
            suggestedSubType = autoType?.id;
          } else if (vt.includes('truck')) {
            // Find any truck type
            const truckType = vehicleTypesList.find(v => v.category === 'Truck');
            suggestedSubType = truckType?.id;
          } else if (vt.includes('loader') || vt.includes('electric')) {
            // Find any e-loader type
            const loaderType = vehicleTypesList.find(v => v.category === 'E-Loader');
            suggestedSubType = loaderType?.id;
          }
        }
      }
      
      if (suggestedSubType) {
        rider.vehicleSubType = suggestedSubType;
        await rider.save();
        updatedCount++;
        console.log(`✅ Updated: ${rider.phone} (${rider.name || 'N/A'}) | ${vehicleType} → ${suggestedSubType}`);
      } else {
        skippedCount++;
        console.log(`⏭️  Skipped: ${rider.phone} (${rider.name || 'N/A'}) | vehicleType: ${vehicleType || 'NOT SET'} - Cannot determine subtype`);
      }
    }
    
    console.log('\n' + '═'.repeat(80));
    console.log('📊 Summary:');
    console.log(`   ✅ Updated: ${updatedCount} riders`);
    console.log(`   ⏭️  Skipped: ${skippedCount} riders`);
    console.log('═'.repeat(80));
    
    if (skippedCount > 0) {
      console.log('\n⚠️  Manual Action Required:');
      console.log('   The skipped riders need to be updated manually or through the app.');
      console.log('   They should select their specific vehicle subtype in the Partner App.\n');
    }

    await mongoose.disconnect();
    console.log('\n✅ Done! Database disconnected.');
    
  } catch (error) {
    console.error('❌ Error:', error);
    await mongoose.disconnect();
    process.exit(1);
  }
}

updateRiderSubtypes();
