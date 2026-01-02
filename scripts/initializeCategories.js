const mongoose = require('mongoose');
const VehicleCategory = require('../models/VehicleCategory');
const DynamicPricing = require('../models/DynamicPricing');
require('dotenv').config();

mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => {
  console.log('✅ Connected to MongoDB');
  initializeCategories();
}).catch(err => {
  console.error('❌ MongoDB connection error:', err);
});

const initializeCategories = async () => {
  try {
    console.log('\n🚀 Initializing Vehicle Categories...\n');

    // Check if categories already exist
    const existingCategories = await VehicleCategory.countDocuments();
    if (existingCategories > 0) {
      console.log('⚠️  Categories already exist!');
      console.log(`   - Found ${existingCategories} categories`);
      const categories = await VehicleCategory.find().select('name displayName vehicleTypeCount');
      categories.forEach(cat => {
        console.log(`   - ${cat.name}: ${cat.displayName} (${cat.vehicleTypeCount} types)`);
      });
      process.exit(0);
    }

    // Default categories to create
    const defaultCategories = [
      {
        name: '2W',
        displayName: 'Two Wheeler',
        description: 'Motorcycles, scooters and bikes for light package delivery',
        icon: 'two-wheeler.png',
        defaults: {
          platformFee: 8,
          baseFare: 50,
          capacity: 35,
          waitingChargePerMinute: 3.5,
          freeWaitingMinutes: 7
        },
        businessRules: {
          minDistanceKm: 0.5,
          maxDistanceKm: 50,
          isIntercity: false
        },
        sortOrder: 1
      },
      {
        name: '3W',
        displayName: 'Three Wheeler',
        description: 'Auto rickshaws for medium package delivery',
        icon: 'three-wheeler.png',
        defaults: {
          platformFee: 10,
          baseFare: 80,
          capacity: 100,
          waitingChargePerMinute: 4.5,
          freeWaitingMinutes: 7
        },
        businessRules: {
          minDistanceKm: 1,
          maxDistanceKm: 75,
          isIntercity: false
        },
        sortOrder: 2
      },
      {
        name: 'MINI-TRUCK',
        displayName: 'Mini Truck',
        description: 'Small trucks for furniture and bulk deliveries',
        icon: 'mini-truck.png',
        defaults: {
          platformFee: 12,
          baseFare: 170,
          capacity: 500,
          waitingChargePerMinute: 6,
          freeWaitingMinutes: 10
        },
        businessRules: {
          minDistanceKm: 2,
          maxDistanceKm: 100,
          isIntercity: true
        },
        sortOrder: 3
      },
      {
        name: 'TEMPO',
        displayName: 'Tempo',
        description: 'Large tempo trucks for heavy goods transport',
        icon: 'tempo.png',
        defaults: {
          platformFee: 12,
          baseFare: 230,
          capacity: 1000,
          waitingChargePerMinute: 8,
          freeWaitingMinutes: 10
        },
        businessRules: {
          minDistanceKm: 5,
          maxDistanceKm: 200,
          isIntercity: true
        },
        sortOrder: 4
      }
    ];

    // Create categories
    for (const categoryData of defaultCategories) {
      const category = new VehicleCategory(categoryData);
      await category.save();
      console.log(`✅ Created category: ${category.name} - ${category.displayName}`);
    }

    // Update existing DynamicPricing records to link with categories
    console.log('\n🔗 Linking existing vehicle types with categories...');
    
    const existingPricing = await DynamicPricing.find();
    let linkedCount = 0;
    
    for (const pricing of existingPricing) {
      const category = await VehicleCategory.findOne({ name: pricing.category });
      if (category) {
        pricing.categoryId = category._id;
        await pricing.save();
        linkedCount++;
        console.log(`🔗 Linked ${pricing.vehicleType} to category ${category.name}`);
      }
    }
    
    // Update vehicle type counts
    console.log('\n📊 Updating category vehicle type counts...');
    const categories = await VehicleCategory.find();
    for (const category of categories) {
      await category.updateVehicleTypeCount();
      console.log(`📊 ${category.name}: ${category.vehicleTypeCount} types`);
    }

    console.log('\n✅ Vehicle Categories initialization completed!');
    console.log(`   - Created ${defaultCategories.length} categories`);
    console.log(`   - Linked ${linkedCount} existing vehicle types`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error initializing categories:', error);
    process.exit(1);
  }
};