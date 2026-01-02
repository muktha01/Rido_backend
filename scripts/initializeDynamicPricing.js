const mongoose = require('mongoose');
const DynamicPricing = require('../models/DynamicPricing');
const PricingFactors = require('../models/PricingFactors');
require('dotenv').config();

mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => {
  console.log('✅ Connected to MongoDB');
  initializeDynamicPricing();
}).catch(err => {
  console.error('❌ MongoDB connection error:', err);
});

const initializeDynamicPricing = async () => {
  try {
    console.log('\n🚀 Initializing Dynamic Pricing System...\n');

    // Check if data already exists
    const existingPricing = await DynamicPricing.countDocuments();
    const existingFactors = await PricingFactors.countDocuments();

    if (existingPricing > 0 && existingFactors > 0) {
      console.log('⚠️  Dynamic pricing data already exists!');
      console.log(`   - Vehicle Pricing Configs: ${existingPricing}`);
      console.log(`   - Pricing Factors: ${existingFactors}`);
      
      const existingConfigs = await DynamicPricing.find();
      console.log('\n📋 Existing Vehicle Configurations:');
      existingConfigs.forEach(config => {
        console.log(`   - ${config.vehicleType}: Base ₹${config.baseFare.default}, ${config.distanceSlabs.length} distance slabs`);
      });
      
      process.exit(0);
    }

    // Initialize 2W (Bike) Pricing
    const bike2W = new DynamicPricing({
      vehicleType: '2W-Scooter',
      category: '2W',
      subType: 'Scooter',
      displayName: '2-Wheeler (Scooter)',
      baseFare: { min: 45, max: 60, default: 55 },
      distanceSlabs: [
        { minKm: 0, maxKm: 2, ratePerKm: 12, description: 'Short distance' },
        { minKm: 2, maxKm: 8, ratePerKm: 14, description: 'Medium distance' },
        { minKm: 8, maxKm: 20, ratePerKm: 16, description: 'Long distance' }
      ],
      aiPricing: { enabled: true, minKm: 20, minRate: 18, maxRate: 25 },
      platformFee: { percentage: 8, minAmount: 0, maxAmount: 1000 },
      gst: { percentage: 0, applicableOn: 'platformFee' },
      waitingCharges: { enabled: true, freeMinutes: 7, chargePerMinute: 3.5 },
      loadCharges: {
        enabled: true,
        slabs: [
          { minKg: 0, maxKg: 10, charge: 0, description: 'Free' },
          { minKg: 10, maxKg: 20, charge: 20, description: 'Light load' },
          { minKg: 20, maxKg: 35, charge: 40, description: 'Medium load' }
        ]
      },
      helperCharges: { enabled: true, oneHelper: 60, twoHelpers: 120 },
      pickupComplexity: {
        enabled: true,
        charges: { apartment: 10, noParking: 15, warehouse: 25, remoteLocation: 30 }
      },
      capacity: { maxWeight: 35, maxVolume: 0.5, description: 'Light goods, small packages' },
      isActive: true,
      version: '2.0.0'
    });

    // Initialize 3W (Auto) Pricing
    const auto3W = new DynamicPricing({
      vehicleType: '3W',
      category: '3W',
      subType: 'Auto',
      displayName: '3-Wheeler (Auto)',
      baseFare: { min: 70, max: 85, default: 80 },
      distanceSlabs: [
        { minKm: 0, maxKm: 2, ratePerKm: 18, description: 'Short distance' },
        { minKm: 2, maxKm: 8, ratePerKm: 21, description: 'Medium distance' },
        { minKm: 8, maxKm: 20, ratePerKm: 25, description: 'Long distance' }
      ],
      aiPricing: { enabled: true, minKm: 20, minRate: 28, maxRate: 35 },
      platformFee: { percentage: 10, minAmount: 0, maxAmount: 1000 },
      gst: { percentage: 0, applicableOn: 'platformFee' },
      waitingCharges: { enabled: true, freeMinutes: 7, chargePerMinute: 4.5 },
      loadCharges: {
        enabled: true,
        slabs: [
          { minKg: 0, maxKg: 10, charge: 0, description: 'Free' },
          { minKg: 10, maxKg: 20, charge: 20, description: 'Light load' },
          { minKg: 20, maxKg: 50, charge: 40, description: 'Medium load' },
          { minKg: 50, maxKg: 100, charge: 80, description: 'Heavy load' }
        ]
      },
      helperCharges: { enabled: true, oneHelper: 60, twoHelpers: 120 },
      pickupComplexity: {
        enabled: true,
        charges: { apartment: 10, noParking: 20, warehouse: 40, remoteLocation: 50 }
      },
      capacity: { maxWeight: 100, maxVolume: 1.5, description: 'Medium goods, multiple packages' },
      isActive: true,
      version: '2.0.0'
    });

    // Initialize Mini-Truck Pricing
    const miniTruck = new DynamicPricing({
      vehicleType: 'Mini-Truck',
      category: 'Mini-Truck',
      subType: 'Mini-Truck',
      displayName: 'Mini Truck (7ft/9ft/10ft)',
      baseFare: { min: 140, max: 200, default: 170 },
      distanceSlabs: [
        { minKm: 0, maxKm: 2, ratePerKm: 25, description: 'Short distance' },
        { minKm: 2, maxKm: 8, ratePerKm: 30, description: 'Medium distance' },
        { minKm: 8, maxKm: 20, ratePerKm: 36, description: 'Long distance' }
      ],
      aiPricing: { enabled: true, minKm: 20, minRate: 40, maxRate: 55 },
      platformFee: { percentage: 12, minAmount: 0, maxAmount: 1000 },
      gst: { percentage: 0, applicableOn: 'platformFee' },
      waitingCharges: { enabled: true, freeMinutes: 7, chargePerMinute: 6 },
      loadCharges: {
        enabled: true,
        slabs: [
          { minKg: 0, maxKg: 10, charge: 0, description: 'Free' },
          { minKg: 10, maxKg: 50, charge: 30, description: 'Light load' },
          { minKg: 50, maxKg: 200, charge: 60, description: 'Medium load' },
          { minKg: 200, maxKg: 500, charge: 120, description: 'Heavy load' }
        ]
      },
      helperCharges: { enabled: true, oneHelper: 80, twoHelpers: 150 },
      pickupComplexity: {
        enabled: true,
        charges: { apartment: 15, noParking: 25, warehouse: 50, remoteLocation: 70 }
      },
      capacity: { maxWeight: 500, maxVolume: 3, description: 'Large goods, furniture' },
      isActive: true,
      version: '2.0.0'
    });

    // Initialize Tempo Pricing
    const tempo = new DynamicPricing({
      vehicleType: 'Tempo',
      category: 'Tempo',
      subType: 'Tempo',
      displayName: 'Tempo (14ft/17ft)',
      baseFare: { min: 200, max: 260, default: 230 },
      distanceSlabs: [
        { minKm: 0, maxKm: 2, ratePerKm: 35, description: 'Short distance' },
        { minKm: 2, maxKm: 8, ratePerKm: 42, description: 'Medium distance' },
        { minKm: 8, maxKm: 20, ratePerKm: 52, description: 'Long distance' }
      ],
      aiPricing: { enabled: true, minKm: 20, minRate: 60, maxRate: 80 },
      platformFee: { percentage: 12, minAmount: 0, maxAmount: 1000 },
      gst: { percentage: 0, applicableOn: 'platformFee' },
      waitingCharges: { enabled: true, freeMinutes: 7, chargePerMinute: 8 },
      loadCharges: {
        enabled: true,
        slabs: [
          { minKg: 0, maxKg: 10, charge: 0, description: 'Free' },
          { minKg: 10, maxKg: 100, charge: 50, description: 'Light load' },
          { minKg: 100, maxKg: 500, charge: 100, description: 'Medium load' },
          { minKg: 500, maxKg: 1000, charge: 200, description: 'Heavy load' }
        ]
      },
      helperCharges: { enabled: true, oneHelper: 100, twoHelpers: 180 },
      pickupComplexity: {
        enabled: true,
        charges: { apartment: 20, noParking: 30, warehouse: 60, remoteLocation: 100 }
      },
      capacity: { maxWeight: 1000, maxVolume: 6, description: 'Very large goods, bulk items' },
      isActive: true,
      version: '2.0.0'
    });

    // Initialize 2W-Bikes (separate subtype)
    const bikes2W = new DynamicPricing({
      vehicleType: '2W-Bikes',
      category: '2W',
      subType: 'Bikes',
      displayName: 'Bikes',
      baseFare: { min: 25, max: 35, default: 30 },
      distanceSlabs: [
        { minKm: 0, maxKm: 2, ratePerKm: 10, description: 'Short distance' },
        { minKm: 2, maxKm: 8, ratePerKm: 12, description: 'Medium distance' },
        { minKm: 8, maxKm: 20, ratePerKm: 15, description: 'Long distance' }
      ],
      aiPricing: { enabled: true, minKm: 20, minRate: 18, maxRate: 25 },
      platformFee: { percentage: 8, minAmount: 0, maxAmount: 1000 },
      gst: { percentage: 0, applicableOn: 'platformFee' },
      waitingCharges: { enabled: true, freeMinutes: 7, chargePerMinute: 3 },
      loadCharges: {
        enabled: true,
        slabs: [
          { minKg: 0, maxKg: 10, charge: 0, description: 'Free' },
          { minKg: 10, maxKg: 20, charge: 15, description: 'Light load' },
          { minKg: 20, maxKg: 35, charge: 30, description: 'Medium load' }
        ]
      },
      helperCharges: { enabled: true, oneHelper: 60, twoHelpers: 120 },
      pickupComplexity: {
        enabled: true,
        charges: { apartment: 10, noParking: 15, warehouse: 25, remoteLocation: 30 }
      },
      capacity: { maxWeight: 35, maxVolume: 0.5, description: 'Light goods, small packages' },
      isActive: true,
      version: '2.0.0'
    });

    // Save vehicle pricing
    await bike2W.save();
    await auto3W.save();
    await miniTruck.save();
    await tempo.save();
    await bikes2W.save();

    console.log('✅ Vehicle Pricing Configurations Created:');
    console.log('   - 2W-Scooter (2W category)');
    console.log('   - 2W-Bikes (2W category)');
    console.log('   - 3W (Auto)');
    console.log('   - Mini-Truck');
    console.log('   - Tempo');
    console.log('   - Mini-Truck');
    console.log('   - Tempo');

    // Initialize Pricing Factors
    const pricingFactors = new PricingFactors({
      weatherFactor: {
        enabled: false, // Start disabled, admin can enable
        conditions: {
          clear: 0,
          lightRain: 5,
          heavyRain: 10,
          storm: 20,
          extremeHeat: 10,
          extremeCold: 10
        },
        description: 'Weather-based price adjustment introduced in 2025'
      },
      trafficFactor: {
        enabled: true,
        conditions: {
          low: 0,
          normal: 5,
          high: 10,
          severe: 20
        },
        apiProvider: 'google',
        description: 'Real-time traffic-based pricing using Google/TomTom API'
      },
      surgeFactor: {
        enabled: true,
        config: {
          formula: '(activeOrders / activeDrivers) ^ 0.7',
          multipliers: {
            low: 1.0,
            medium: 1.2,
            high: 1.5,
            veryHigh: 1.9,
            extreme: 2.6
          },
          thresholds: {
            medium: 1.1,
            high: 1.3,
            veryHigh: 1.6,
            extreme: 2.2
          },
          maxMultiplier: 3.0
        },
        description: 'Dynamic surge pricing based on driver availability'
      },
      pickupComplexityFactor: {
        enabled: true,
        description: 'Additional charges for difficult pickup locations'
      },
      loadChargesFactor: {
        enabled: true,
        description: 'Weight-based additional charges'
      },
      waitingChargesFactor: {
        enabled: true,
        description: 'Time-based waiting charges after free minutes'
      },
      timeSlotFactor: {
        enabled: false, // Start disabled
        peakHours: [
          { startTime: '08:00', endTime: '10:00', multiplier: 1.2, label: 'Morning Peak' },
          { startTime: '17:00', endTime: '20:00', multiplier: 1.3, label: 'Evening Peak' }
        ],
        description: 'Time-based pricing for peak hours'
      },
      holidayFactor: {
        enabled: false, // Start disabled
        multiplier: 1.5,
        holidays: [],
        description: 'Special pricing for holidays'
      },
      globalSettings: {
        currency: 'INR',
        currencySymbol: '₹',
        roundingRule: 'nearest',
        minimumBookingAmount: 50,
        maximumBookingAmount: 50000
      },
      isActive: true,
      version: '2.0.0'
    });

    await pricingFactors.save();

    console.log('\n✅ Pricing Factors Configuration Created');
    console.log('   - Weather Factor: Disabled (can be enabled by admin)');
    console.log('   - Traffic Factor: Enabled');
    console.log('   - Surge Factor: Enabled');
    console.log('   - Pickup Complexity: Enabled');
    console.log('   - Load Charges: Enabled');
    console.log('   - Waiting Charges: Enabled');
    console.log('   - Time Slot Factor: Disabled');
    console.log('   - Holiday Factor: Disabled');

    console.log('\n🎉 Dynamic Pricing System Initialized Successfully!');
    console.log('\n📝 Next Steps:');
    console.log('   1. Test the pricing calculation: node scripts/testDynamicPricing.js');
    console.log('   2. Access admin panel to modify configurations');
    console.log('   3. Toggle pricing factors on/off as needed');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error initializing dynamic pricing:', error);
    process.exit(1);
  }
};
