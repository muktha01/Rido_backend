const mongoose = require('mongoose');
const VehicleCategory = require('../models/VehicleCategory');
require('dotenv').config();

mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => {
  console.log('✅ Connected to MongoDB');
  updateCategorySortOrder();
}).catch(err => {
  console.error('❌ MongoDB connection error:', err);
});

const updateCategorySortOrder = async () => {
  try {
    console.log('\n🔄 Updating category sort order...\n');

    // Define the desired order: 2W, 3W, Truck, E-loader
    const categoryOrder = [
      { name: '2W', sortOrder: 1 },
      { name: '3W', sortOrder: 2 },
      { name: 'TRUCK', sortOrder: 3 },
      { name: 'E-LOADER', sortOrder: 4 }
    ];

    for (const category of categoryOrder) {
      const result = await VehicleCategory.updateOne(
        { name: category.name },
        { sortOrder: category.sortOrder }
      );
      
      if (result.modifiedCount > 0) {
        console.log(`✅ Updated ${category.name} sort order to ${category.sortOrder}`);
      } else {
        console.log(`⚠️  Category ${category.name} not found or already has correct sort order`);
      }
    }

    console.log('\n✅ Category sort order updated successfully!');
    console.log('Order: 2W → 3W → Truck → E-loader');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error updating sort order:', error);
    process.exit(1);
  }
};