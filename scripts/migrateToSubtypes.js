/**
 * Migration Script: Convert existing vehicles to subtype structure
 * Adds category, subType, and displayName fields to existing vehicle pricing
 */

require('dotenv').config();
const mongoose = require('mongoose');
const DynamicPricing = require('../models/DynamicPricing');

const MONGO_URI = process.env.MONGODB_URI;

// Mapping for existing vehicles to new structure
const vehicleMapping = {
  '2W': {
    category: '2W',
    subType: 'Standard',
    displayName: 'Standard 2-Wheeler',
    sortOrder: 1
  },
  '3W': {
    category: '3W',
    subType: 'Standard',
    displayName: 'Standard 3-Wheeler',
    sortOrder: 1
  },
  'Mini-Truck': {
    category: 'Mini-Truck',
    subType: 'Standard',
    displayName: 'Standard Mini-Truck',
    sortOrder: 1
  },
  'Tempo': {
    category: 'Tempo',
    subType: 'Standard',
    displayName: 'Standard Tempo',
    sortOrder: 1
  },
  'Truck': {
    category: 'Truck',
    subType: 'Standard',
    displayName: 'Standard Truck',
    sortOrder: 1
  },
  'E-Loader': {
    category: 'E-Loader',
    subType: 'Standard',
    displayName: 'Standard E-Loader',
    sortOrder: 1
  }
};

async function migrateToSubtypes() {
  try {
    console.log('🔌 Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB\n');

    const vehicles = await DynamicPricing.find({});
    console.log(`📊 Found ${vehicles.length} vehicle pricing configurations\n`);

    let updatedCount = 0;
    let skippedCount = 0;

    for (const vehicle of vehicles) {
      // Check if already migrated
      if (vehicle.category && vehicle.subType) {
        console.log(`⏭️  Skipping ${vehicle.vehicleType} - already migrated`);
        skippedCount++;
        continue;
      }

      const mapping = vehicleMapping[vehicle.vehicleType];
      if (!mapping) {
        console.log(`⚠️  No mapping found for ${vehicle.vehicleType} - skipping`);
        skippedCount++;
        continue;
      }

      // Update vehicle with new fields
      vehicle.category = mapping.category;
      vehicle.subType = mapping.subType;
      vehicle.displayName = mapping.displayName;
      vehicle.sortOrder = mapping.sortOrder;

      await vehicle.save();

      console.log(`✅ Migrated ${vehicle.vehicleType}:`, {
        category: mapping.category,
        subType: mapping.subType,
        displayName: mapping.displayName
      });
      updatedCount++;
    }

    console.log('\n' + '='.repeat(60));
    console.log(`✅ Migration completed!`);
    console.log(`   Updated: ${updatedCount} vehicles`);
    console.log(`   Skipped: ${skippedCount} vehicles`);
    console.log('='.repeat(60));

    // Print suggested subtypes to add
    console.log('\n📋 Suggested Subtypes to Add:');
    console.log('=' .repeat(60));
    console.log('2W Category:');
    console.log('  - 2W-Bike (add via admin panel)');
    console.log('  - 2W-Scooter (add via admin panel)');
    console.log('\n3W Category:');
    console.log('  - 3W-Auto (add via admin panel)');
    console.log('  - 3W-Passenger (add via admin panel)');
    console.log('  - 3W-Cargo (add via admin panel)');
    console.log('\nMini-Truck Category:');
    console.log('  - Mini-Truck-407 (add via admin panel)');
    console.log('  - Mini-Truck-Tata-Ace (add via admin panel)');
    console.log('\nTempo Category:');
    console.log('  - Tempo-10ft (add via admin panel)');
    console.log('  - Tempo-14ft (add via admin panel)');
    console.log('  - Tempo-17ft (add via admin panel)');

  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from MongoDB');
  }
}

// Run the migration
if (require.main === module) {
  migrateToSubtypes()
    .then(() => {
      console.log('\n✅ Script completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Script failed:', error);
      process.exit(1);
    });
}

module.exports = migrateToSubtypes;
