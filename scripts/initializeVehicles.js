/**
 * Initialize Vehicle Configurations
 * Creates proper vehicle types with subtypes for the admin panel
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Vehicle = require('../models/Vehicle');

const vehicleConfigs = [
  // 2W Category
  {
    vehicleType: '2W',
    subType: 'Bike',
    displayName: 'Bike (2-Wheeler)',
    description: 'Standard motorcycle for small packages and documents',
    capacity: '35 Kg',
    features: ['Fast delivery', 'Traffic-friendly', 'Low cost'],
    image: 'https://via.placeholder.com/150x100?text=Bike',
    isActive: true,
    sortOrder: 1
  },
  {
    vehicleType: '2W',
    subType: 'Scooter',
    displayName: 'Scooter (2-Wheeler)',
    description: 'Electric or petrol scooter for quick deliveries',
    capacity: '25 Kg',
    features: ['Eco-friendly', 'City delivery', 'Compact'],
    image: 'https://via.placeholder.com/150x100?text=Scooter',
    isActive: true,
    sortOrder: 2
  },
  {
    vehicleType: '2W',
    subType: 'Electric Bike',
    displayName: 'Electric Bike (2-Wheeler)',
    description: 'Environment-friendly electric bike',
    capacity: '30 Kg',
    features: ['Zero emission', 'Silent operation', 'Cost effective'],
    image: 'https://via.placeholder.com/150x100?text=E-Bike',
    isActive: true,
    sortOrder: 3
  },
  
  // 3W Category
  {
    vehicleType: '3W',
    subType: 'Auto',
    displayName: 'Auto Rickshaw (3-Wheeler)',
    description: 'Standard auto rickshaw for medium loads',
    capacity: '100 Kg',
    features: ['Medium capacity', 'Passenger + goods', 'Affordable'],
    image: 'https://via.placeholder.com/150x100?text=Auto',
    isActive: true,
    sortOrder: 1
  },
  {
    vehicleType: '3W',
    subType: 'Electric Auto',
    displayName: 'Electric Auto (3-Wheeler)',
    description: 'Electric auto rickshaw for eco-friendly delivery',
    capacity: '80 Kg',
    features: ['Eco-friendly', 'Low noise', 'Government subsidized'],
    image: 'https://via.placeholder.com/150x100?text=E-Auto',
    isActive: true,
    sortOrder: 2
  },
  
  // Truck Category
  {
    vehicleType: 'Truck',
    subType: 'Mini Truck',
    displayName: 'Mini Truck (Tata Ace)',
    description: 'Small truck for heavy goods and furniture',
    capacity: '750 Kg',
    features: ['High capacity', 'Furniture delivery', 'Long distance'],
    image: 'https://via.placeholder.com/150x100?text=Mini-Truck',
    isActive: true,
    sortOrder: 1
  },
  {
    vehicleType: 'Truck',
    subType: 'Pickup Truck',
    displayName: 'Pickup Truck (8ft)',
    description: 'Medium truck for bulk deliveries',
    capacity: '1500 Kg',
    features: ['Bulk delivery', 'Construction material', 'Inter-city'],
    image: 'https://via.placeholder.com/150x100?text=Pickup',
    isActive: true,
    sortOrder: 2
  },
  
  // E-Loader Category
  {
    vehicleType: 'E-Loader',
    subType: 'E-Loader',
    displayName: 'E-Loader (Electric)',
    description: 'Electric goods carrier for eco-friendly transport',
    capacity: '500 Kg',
    features: ['Electric', 'Zero emission', 'City approved'],
    image: 'https://via.placeholder.com/150x100?text=E-Loader',
    isActive: true,
    sortOrder: 1
  }
];

const initializeVehicles = async () => {
  try {
    console.log('🔧 INITIALIZING VEHICLE CONFIGURATIONS...\n');

    // Check if vehicles already exist
    const existingCount = await Vehicle.countDocuments();
    if (existingCount > 0) {
      console.log(`⚠️  Found ${existingCount} existing vehicle configurations`);
      const vehicles = await Vehicle.find();
      console.log('\n📋 Existing Vehicle Configurations:');
      vehicles.forEach(v => {
        console.log(`   - ${v.vehicleType} > ${v.subType}: ${v.displayName}`);
      });
      
      console.log('\n❓ Do you want to recreate all vehicle configurations? (This will delete existing ones)');
      // For script purposes, we'll recreate
    }

    // Clear existing vehicles
    await Vehicle.deleteMany({});
    console.log('🗑️  Cleared existing vehicle configurations');

    // Insert new vehicle configurations
    const createdVehicles = await Vehicle.insertMany(vehicleConfigs);
    console.log(`✅ Created ${createdVehicles.length} vehicle configurations:\n`);

    // Group by vehicleType for display
    const grouped = {};
    createdVehicles.forEach(vehicle => {
      if (!grouped[vehicle.vehicleType]) {
        grouped[vehicle.vehicleType] = [];
      }
      grouped[vehicle.vehicleType].push(vehicle);
    });

    Object.entries(grouped).forEach(([type, vehicles]) => {
      console.log(`📋 ${type} Category (${vehicles.length} subtypes):`);
      vehicles.forEach(v => {
        console.log(`   - ${v.subType}: ${v.displayName} (${v.capacity})`);
      });
      console.log('');
    });

    console.log('🎉 Vehicle configurations initialized successfully!');
    console.log('\n📝 Next Steps:');
    console.log('   1. Refresh admin panel to see vehicle subtypes');
    console.log('   2. Configure pricing for each vehicle subtype');
    console.log('   3. Update partner app registration to use proper vehicle types');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error initializing vehicles:', error);
    process.exit(1);
  }
};

mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => {
  console.log('✅ Connected to MongoDB');
  initializeVehicles();
}).catch(err => {
  console.error('❌ MongoDB connection error:', err);
  process.exit(1);
});