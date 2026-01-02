const mongoose = require('mongoose');
require('dotenv').config();

const DynamicPricing = require('./models/DynamicPricing');

async function enableDynamicPricing() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB\n');

    console.log('🔄 Enabling dynamic pricing for all vehicle types...\n');

    // Update all vehicle types to enable dynamic pricing
    const result = await DynamicPricing.updateMany(
      {},
      {
        $set: {
          'dynamicPricing.enabled': true,
          'dynamicPricing.weatherMultiplier': true,
          'dynamicPricing.trafficMultiplier': true,
          'dynamicPricing.surgeMultiplier': true
        }
      }
    );

    console.log(`✅ Updated ${result.modifiedCount} vehicle type(s)`);

    // Verify the changes
    console.log('\n📊 Verification:\n');
    const configs = await DynamicPricing.find().sort({ category: 1, sortOrder: 1 });
    
    for (const config of configs) {
      console.log(`${config.dynamicPricing.enabled ? '✅' : '❌'} ${config.displayName}`);
      if (config.dynamicPricing.enabled) {
        console.log(`   Weather: ${config.dynamicPricing.weatherMultiplier ? '✅' : '❌'}`);
        console.log(`   Traffic: ${config.dynamicPricing.trafficMultiplier ? '✅' : '❌'}`);
        console.log(`   Surge: ${config.dynamicPricing.surgeMultiplier ? '✅' : '❌'}`);
      }
    }

    console.log('\n🎉 Dynamic pricing enabled for all vehicle types!');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await mongoose.connection.close();
  }
}

enableDynamicPricing();
