/**
 * Migration Script: Add stopCharges configuration to existing vehicle pricing
 * Run this once to update all vehicle pricing records with multi-stop charges
 */

const mongoose = require('mongoose');
const DynamicPricing = require('../models/DynamicPricing');

// MongoDB connection
const MONGO_URI = process.env.MONGO_URI || 'mongodb+srv://ridodrop:b5OkYxdpKXNJJDOJ@ridodrop-new-cluster.xvxj2.mongodb.net/ridodrop-db?retryWrites=true&w=majority&appName=ridodrop-new-cluster';

// Default stop charges configuration by vehicle type
const defaultStopCharges = {
  '2W': {
    enabled: true,
    perStopCharge: 10,
    maxStops: 10,
    freeStops: 0,
    description: 'Additional charge per intermediate stop for 2-Wheeler'
  },
  '3W': {
    enabled: true,
    perStopCharge: 15,
    maxStops: 10,
    freeStops: 0,
    description: 'Additional charge per intermediate stop for 3-Wheeler'
  },
  'Truck': {
    enabled: true,
    perStopCharge: 25,
    maxStops: 10,
    freeStops: 0,
    description: 'Additional charge per intermediate stop for Truck'
  },
  'Mini-Truck': {
    enabled: true,
    perStopCharge: 20,
    maxStops: 10,
    freeStops: 0,
    description: 'Additional charge per intermediate stop for Mini-Truck'
  },
  'Tempo': {
    enabled: true,
    perStopCharge: 20,
    maxStops: 10,
    freeStops: 0,
    description: 'Additional charge per intermediate stop for Tempo'
  },
  'E-Loader': {
    enabled: true,
    perStopCharge: 12,
    maxStops: 10,
    freeStops: 0,
    description: 'Additional charge per intermediate stop for E-Loader'
  }
};

async function addStopCharges() {
  try {
    console.log('🔌 Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB\n');

    // Get all vehicle pricing configurations
    const vehicles = await DynamicPricing.find({});
    console.log(`📊 Found ${vehicles.length} vehicle pricing configurations\n`);

    let updatedCount = 0;
    let skippedCount = 0;

    for (const vehicle of vehicles) {
      // Check if stopCharges already exists
      if (vehicle.stopCharges && vehicle.stopCharges.enabled !== undefined) {
        console.log(`⏭️  Skipping ${vehicle.vehicleType} - already has stopCharges configuration`);
        skippedCount++;
        continue;
      }

      // Add default stopCharges configuration
      const stopChargesConfig = defaultStopCharges[vehicle.vehicleType] || {
        enabled: true,
        perStopCharge: 15,
        maxStops: 10,
        freeStops: 0,
        description: `Additional charge per intermediate stop for ${vehicle.vehicleType}`
      };

      vehicle.stopCharges = stopChargesConfig;
      await vehicle.save();

      console.log(`✅ Updated ${vehicle.vehicleType}:`, {
        enabled: stopChargesConfig.enabled,
        perStopCharge: `₹${stopChargesConfig.perStopCharge}`,
        maxStops: stopChargesConfig.maxStops
      });
      updatedCount++;
    }

    console.log('\n' + '='.repeat(60));
    console.log(`✅ Migration completed!`);
    console.log(`   Updated: ${updatedCount} vehicles`);
    console.log(`   Skipped: ${skippedCount} vehicles (already configured)`);
    console.log('='.repeat(60));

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
  addStopCharges()
    .then(() => {
      console.log('\n✅ Script completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Script failed:', error);
      process.exit(1);
    });
}

module.exports = addStopCharges;
