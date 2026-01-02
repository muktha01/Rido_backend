const DynamicPricing = require('../models/DynamicPricing');
const VehicleCategory = require('../models/VehicleCategory');
const PricingFactors = require('../models/PricingFactors');
const pricingEngine = require('../utils/pricingEngine');
const { getTrafficLevel, getWeatherCondition, getActiveOrdersDriversCount, getAllPricingFactors } = require('../utils/externalApis');

/**
 * Get all vehicle pricing configurations
 */
exports.getAllVehiclePricing = async (req, res) => {
  try {
    const { isActive, category, grouped } = req.query;
    
    const filter = {};
    if (isActive !== undefined) {
      filter.isActive = isActive === 'true';
    }
    if (category) {
      filter.category = category;
    }
    
    const pricingConfigs = await DynamicPricing.find(filter).sort({ category: 1, sortOrder: 1, vehicleType: 1 });
    
    // If grouped=true, group by category
    if (grouped === 'true') {
      const groupedData = {};
      pricingConfigs.forEach(config => {
        if (!groupedData[config.category]) {
          groupedData[config.category] = [];
        }
        groupedData[config.category].push(config);
      });
      
      return res.json({
        success: true,
        count: pricingConfigs.length,
        data: groupedData
      });
    }
    
    res.json({
      success: true,
      count: pricingConfigs.length,
      data: pricingConfigs
    });
  } catch (error) {
    console.error('❌ Error fetching vehicle pricing:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching vehicle pricing configurations',
      error: error.message
    });
  }
};

/**
 * Get pricing configuration for specific vehicle type
 */
exports.getVehiclePricing = async (req, res) => {
  try {
    const { vehicleType } = req.params;
    
    const pricing = await DynamicPricing.findOne({ vehicleType: vehicleType, isActive: true });
    
    if (!pricing) {
      return res.status(404).json({
        success: false,
        message: `Pricing configuration not found for vehicle type: ${vehicleType}`
      });
    }
    
    res.json({
      success: true,
      data: pricing
    });
  } catch (error) {
    console.error('❌ Error fetching vehicle pricing:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching vehicle pricing',
      error: error.message
    });
  }
};

/**
 * Create new vehicle pricing configuration
 */
exports.createVehiclePricing = async (req, res) => {
  try {
    const pricingData = req.body;
    
    // Check if pricing already exists for this vehicle
    const existing = await DynamicPricing.findOne({ vehicleType: pricingData.vehicleType });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Pricing configuration already exists for vehicle type: ${pricingData.vehicleType}`
      });
    }
    
    const pricing = new DynamicPricing(pricingData);
    await pricing.save();
    
    // Clear cache
    pricingEngine.clearCache();
    
    res.status(201).json({
      success: true,
      message: 'Vehicle pricing configuration created successfully',
      data: pricing
    });
  } catch (error) {
    console.error('❌ Error creating vehicle pricing:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating vehicle pricing configuration',
      error: error.message
    });
  }
};

/**
 * Update vehicle pricing configuration
 */
exports.updateVehiclePricing = async (req, res) => {
  try {
    const { vehicleType } = req.params;
    const updates = req.body;
    
    const pricing = await DynamicPricing.findOneAndUpdate(
      { vehicleType: vehicleType },
      { ...updates, lastUpdatedBy: req.admin?._id },
      { new: true, runValidators: true }
    );
    
    if (!pricing) {
      return res.status(404).json({
        success: false,
        message: `Pricing configuration not found for vehicle type: ${vehicleType}`
      });
    }
    
    // Clear cache
    pricingEngine.clearCache();
    
    res.json({
      success: true,
      message: 'Vehicle pricing configuration updated successfully',
      data: pricing
    });
  } catch (error) {
    console.error('❌ Error updating vehicle pricing:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating vehicle pricing configuration',
      error: error.message
    });
  }
};

/**
 * Delete vehicle pricing configuration
 */
exports.deleteVehiclePricing = async (req, res) => {
  try {
    const { vehicleType } = req.params;
    
    const pricing = await DynamicPricing.findOneAndDelete({ vehicleType: vehicleType });
    
    if (!pricing) {
      return res.status(404).json({
        success: false,
        message: `Pricing configuration not found for vehicle type: ${vehicleType}`
      });
    }
    
    // Clear cache
    pricingEngine.clearCache();
    
    res.json({
      success: true,
      message: 'Vehicle pricing configuration deleted successfully'
    });
  } catch (error) {
    console.error('❌ Error deleting vehicle pricing:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting vehicle pricing configuration',
      error: error.message
    });
  }
};

/**
 * Get pricing factors configuration
 */
exports.getPricingFactors = async (req, res) => {
  try {
    const factors = await PricingFactors.findOne({ isActive: true }).sort({ effectiveFrom: -1 });
    
    if (!factors) {
      return res.status(404).json({
        success: false,
        message: 'Pricing factors configuration not found'
      });
    }
    
    res.json({
      success: true,
      data: factors
    });
  } catch (error) {
    console.error('❌ Error fetching pricing factors:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching pricing factors',
      error: error.message
    });
  }
};

/**
 * Update pricing factors configuration
 */
exports.updatePricingFactors = async (req, res) => {
  try {
    const updates = req.body;
    
    let factors = await PricingFactors.findOne({ isActive: true }).sort({ effectiveFrom: -1 });
    
    if (!factors) {
      // Create new if doesn't exist
      factors = new PricingFactors({ ...updates, lastUpdatedBy: req.admin?._id });
      await factors.save();
    } else {
      // Update existing
      Object.assign(factors, updates);
      factors.lastUpdatedBy = req.admin?._id;
      await factors.save();
    }
    
    // Clear cache
    pricingEngine.clearCache();
    
    res.json({
      success: true,
      message: 'Pricing factors updated successfully',
      data: factors
    });
  } catch (error) {
    console.error('❌ Error updating pricing factors:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating pricing factors',
      error: error.message
    });
  }
};

/**
 * Toggle specific pricing factor on/off
 */
exports.togglePricingFactor = async (req, res) => {
  try {
    const { factor } = req.params;
    const { enabled } = req.body;
    
    const validFactors = ['weatherFactor', 'trafficFactor', 'surgeFactor', 'pickupComplexityFactor', 'loadChargesFactor', 'waitingChargesFactor', 'timeSlotFactor', 'holidayFactor'];
    
    if (!validFactors.includes(factor)) {
      return res.status(400).json({
        success: false,
        message: `Invalid factor name. Valid factors: ${validFactors.join(', ')}`
      });
    }
    
    const factors = await PricingFactors.findOne({ isActive: true }).sort({ effectiveFrom: -1 });
    
    if (!factors) {
      return res.status(404).json({
        success: false,
        message: 'Pricing factors configuration not found'
      });
    }
    
    factors[factor].enabled = enabled;
    factors.lastUpdatedBy = req.admin?._id;
    await factors.save();
    
    // Clear cache
    pricingEngine.clearCache();
    
    res.json({
      success: true,
      message: `${factor} ${enabled ? 'enabled' : 'disabled'} successfully`,
      data: factors
    });
  } catch (error) {
    console.error('❌ Error toggling pricing factor:', error);
    res.status(500).json({
      success: false,
      message: 'Error toggling pricing factor',
      error: error.message
    });
  }
};

/**
 * Calculate price with real-time external API integration
 */
exports.calculatePrice = async (req, res) => {
  try {
    let params = req.body;
    
    console.log('\n📊 Dynamic Pricing Calculation Request:', {
      vehicleType: params.vehicleType,
      distance: params.distance,
      hasPickupLocation: !!params.pickupLocation,
      hasDropLocation: !!params.dropLocation
    });
    
    // Auto-fetch real-time data if locations provided and values not manually set
    if (params.pickupLocation && params.dropLocation) {
      
      // Fetch traffic if not provided
      if (!params.traffic || params.traffic === 'normal') {
        params.traffic = await getTrafficLevel(params.pickupLocation, params.dropLocation);
        console.log('🚦 Auto-detected traffic level:', params.traffic);
      }
      
      // Fetch weather if not provided
      if (!params.weather || params.weather === 'clear') {
        params.weather = await getWeatherCondition(
          params.pickupLocation.latitude,
          params.pickupLocation.longitude
        );
        console.log('🌤️ Auto-detected weather:', params.weather);
      }
    }
    
    // Auto-fetch active orders/drivers for surge calculation
    if (!params.activeOrders || !params.activeDrivers) {
      const counts = await getActiveOrdersDriversCount();
      params.activeOrders = counts.activeOrders;
      params.activeDrivers = counts.activeDrivers;
      console.log(`🚗 Active: ${counts.activeOrders} orders, ${counts.activeDrivers} drivers`);
    }
    
    // Calculate final price
    const result = await pricingEngine.calculatePrice(params);
    
    console.log('✅ Price calculated:', result.breakdown?.customerPays);
    
    res.json(result);
  } catch (error) {
    console.error('❌ Error calculating price:', error);
    res.status(500).json({
      success: false,
      message: 'Error calculating price',
      error: error.message
    });
  }
};

/**
 * Simulate price for different scenarios (admin tool)
 */
exports.simulatePrice = async (req, res) => {
  try {
    const { vehicleType, distance, scenarios } = req.body;
    
    const results = [];
    
    for (const scenario of scenarios) {
      const params = {
        vehicleType,
        distance,
        ...scenario
      };
      
      const result = await pricingEngine.calculatePrice(params);
      results.push({
        scenario: scenario.label || 'Default',
        ...result
      });
    }
    
    res.json({
      success: true,
      vehicleType,
      distance,
      simulations: results
    });
  } catch (error) {
    console.error('❌ Error simulating price:', error);
    res.status(500).json({
      success: false,
      message: 'Error simulating price',
      error: error.message
    });
  }
};

/**
 * Get all available categories
 */
/**
 * Get Vehicle Types by Category for Partner App
 */
exports.getVehicleTypesByCategory = async (req, res) => {
  try {
    const { category } = req.params;
    console.log(`🚛 [getVehicleTypesByCategory] Fetching types for category: ${category}`);
    
    const vehicleTypes = await DynamicPricing.find({ 
      category: category, 
      isActive: true 
    })
      .select('vehicleType subType displayName baseFare capacity')
      .sort({ subType: 1 })
      .lean();
    
    // Transform to expected format
    const formattedTypes = vehicleTypes.map(type => ({
      _id: type._id,
      type: type.vehicleType, // Partner app expects 'type' field
      name: type.displayName || type.subType,
      subType: type.subType,
      baseFare: type.baseFare?.default || type.baseFare || 0,
      capacity: type.capacity?.maxWeight || 0
    }));
    
    console.log(`✅ [getVehicleTypesByCategory] Types found for ${category}:`, formattedTypes.length);
    
    res.json({
      success: true,
      category: category,
      vehicleTypes: formattedTypes
    });
  } catch (error) {
    console.error(`❌ [getVehicleTypesByCategory] Error for category ${req.params.category}:`, error);
    res.status(500).json({
      success: false,
      message: 'Error fetching vehicle types',
      error: error.message
    });
  }
};

/**
 * Get Categories for Partner App Registration
 */
exports.getCategoriesSimple = async (req, res) => {
  try {
    console.log('📋 [getCategoriesSimple] Fetching simple categories...');
    
    const categories = await VehicleCategory.find({ isActive: true })
      .select('name displayName description icon')
      .sort({ sortOrder: 1, name: 1 })
      .lean();
    
    // Transform to include category field for compatibility
    const formattedCategories = categories.map(category => ({
      _id: category._id,
      category: category.name, // Add category field for partner app
      name: category.displayName || category.name,
      displayName: category.displayName,
      description: category.description,
      icon: category.icon
    }));
    
    console.log('✅ [getCategoriesSimple] Categories found:', formattedCategories.length);
    
    res.json({
      success: true,
      categories: formattedCategories
    });
  } catch (error) {
    console.error('❌ [getCategoriesSimple] Error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching categories',
      error: error.message
    });
  }
};

exports.getCategories = async (req, res) => {
  try {
    const categories = await VehicleCategory.find({ isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .lean();
    
    // Get vehicle types count for each category
    const categoryDetails = await Promise.all(
      categories.map(async (category) => {
        const types = await DynamicPricing.find({ category: category.name, isActive: true })
          .select('vehicleType subType displayName baseFare capacity')
          .sort({ subType: 1 })
          .lean();
        
        return {
          _id: category._id,
          name: category.name,
          displayName: category.displayName,
          description: category.description,
          icon: category.icon,
          defaults: category.defaults,
          typeCount: types.length,
          types: types.map(type => ({
            id: type.vehicleType,
            name: type.subType,
            displayName: type.displayName,
            baseFare: type.baseFare?.default || type.baseFare || 0,
            capacity: type.capacity?.maxWeight || 0
          }))
        };
      })
    );
    
    res.json({
      success: true,
      count: categoryDetails.length,
      data: categoryDetails
    });
  } catch (error) {
    console.error('❌ Error fetching categories:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching categories',
      error: error.message
    });
  }
};

/**
 * Create new category
 */
exports.createCategory = async (req, res) => {
  try {
    const { name, displayName, description, icon, defaults } = req.body;
    
    // Check if category already exists
    const existingCategory = await VehicleCategory.findOne({ name: name.toUpperCase() });
    if (existingCategory) {
      return res.status(400).json({
        success: false,
        message: `Category '${name}' already exists`
      });
    }
    
    // Create new category
    const newCategory = new VehicleCategory({
      name: name.toUpperCase(),
      displayName: displayName || name,
      description: description || '',
      icon: icon || `${name.toLowerCase()}.png`,
      defaults: defaults || {},
      lastUpdatedBy: req.admin?._id
    });
    
    await newCategory.save();
    
    res.status(201).json({
      success: true,
      message: `Category '${name}' created successfully`,
      data: newCategory
    });
  } catch (error) {
    console.error('❌ Error creating category:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating category',
      error: error.message
    });
  }
};

/**
 * Create new vehicle type within existing category
 */
exports.createVehicleTypeInCategory = async (req, res) => {
  try {
    const { category } = req.params;
    const { type, displayName, baseFare, capacity, platformFee } = req.body;
    
    // Check if category exists
    const categoryData = await VehicleCategory.findOne({ name: category.toUpperCase(), isActive: true });
    if (!categoryData) {
      return res.status(404).json({
        success: false,
        message: `Category '${category}' not found`
      });
    }
    
    const vehicleTypeId = `${category.toUpperCase()}-${type}`;
    
    // Check if vehicle type already exists
    const existingType = await DynamicPricing.findOne({ vehicleType: vehicleTypeId });
    if (existingType) {
      return res.status(400).json({
        success: false,
        message: `Vehicle type '${type}' already exists in category '${category}'`
      });
    }
    
    // Use category defaults or provided values
    const defaults = categoryData.defaults || {};
    const finalBaseFare = baseFare || defaults.baseFare || 50;
    const finalCapacity = capacity || defaults.capacity || 50;
    const finalPlatformFee = platformFee || defaults.platformFee || 10;
    
    const newVehicleType = new DynamicPricing({
      vehicleType: vehicleTypeId,
      category: category.toUpperCase(),
      categoryId: categoryData._id,
      subType: type,
      displayName: displayName || `${categoryData.displayName} - ${type}`,
      baseFare: { 
        min: Math.max(20, finalBaseFare - 20),
        max: finalBaseFare + 30,
        default: finalBaseFare
      },
      distanceSlabs: [
        { minKm: 0, maxKm: 5, ratePerKm: Math.max(10, finalBaseFare * 0.3), description: 'Short distance' },
        { minKm: 5, maxKm: 15, ratePerKm: Math.max(12, finalBaseFare * 0.35), description: 'Medium distance' },
        { minKm: 15, maxKm: 50, ratePerKm: Math.max(15, finalBaseFare * 0.4), description: 'Long distance' }
      ],
      aiPricing: { 
        enabled: true, 
        minKm: 20, 
        minRate: Math.max(18, finalBaseFare * 0.5), 
        maxRate: Math.max(25, finalBaseFare * 0.7) 
      },
      platformFee: { 
        percentage: finalPlatformFee,
        minAmount: 0,
        maxAmount: 1000
      },
      gst: { percentage: 0, applicableOn: 'platformFee' },
      capacity: { 
        maxWeight: finalCapacity,
        description: 'Standard capacity'
      },
      waitingCharges: { 
        enabled: true, 
        freeMinutes: defaults.freeWaitingMinutes || 7, 
        chargePerMinute: defaults.waitingChargePerMinute || 4 
      },
      loadCharges: {
        enabled: true,
        slabs: [
          { minKg: 0, maxKg: 10, charge: 0, description: 'Free' },
          { minKg: 10, maxKg: Math.max(20, finalCapacity * 0.5), charge: 20, description: 'Light load' },
          { minKg: Math.max(20, finalCapacity * 0.5), maxKg: finalCapacity, charge: 40, description: 'Heavy load' }
        ]
      },
      helperCharges: { enabled: true, oneHelper: 60, twoHelpers: 120 },
      isActive: true,
      version: '1.0.0'
    });
    
    await newVehicleType.save();
    
    // Update category vehicle type count
    await categoryData.updateVehicleTypeCount();
    
    // Clear cache
    pricingEngine.clearCache();
    
    res.status(201).json({
      success: true,
      message: `Vehicle type '${type}' created successfully in category '${category}'`,
      data: newVehicleType
    });
  } catch (error) {
    console.error('❌ Error creating vehicle type:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating vehicle type',
      error: error.message
    });
  }
};

/**
 * Get vehicle types for customer booking (simplified structure)
 */
exports.getVehicleTypesForBooking = async (req, res) => {
  try {
    const vehicleTypes = await DynamicPricing.find({ isActive: true })
      .select('vehicleType category subType displayName baseFare capacity')
      .sort({ category: 1, subType: 1 })
      .lean();
    
    // Group by category for customer app
    const groupedTypes = {};
    vehicleTypes.forEach(type => {
      if (!groupedTypes[type.category]) {
        groupedTypes[type.category] = [];
      }
      
      groupedTypes[type.category].push({
        id: type.vehicleType,
        name: type.subType,
        displayName: type.displayName,
        baseFare: type.baseFare?.default || type.baseFare || 0,
        capacity: type.capacity?.maxWeight || 0,
        icon: `${type.category.toLowerCase()}.png` // Dynamic icon naming
      });
    });
    
    res.json({
      success: true,
      data: groupedTypes
    });
  } catch (error) {
    console.error('❌ Error fetching vehicle types for booking:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching vehicle types for booking',
      error: error.message
    });
  }
};

/**
 * Delete category and all its vehicle types
 */
exports.deleteCategory = async (req, res) => {
  try {
    const { categoryName } = req.params;
    
    // Check if category exists
    const category = await VehicleCategory.findOne({ name: categoryName.toUpperCase() });
    if (!category) {
      return res.status(404).json({
        success: false,
        message: `Category '${categoryName}' not found`
      });
    }
    
    // Delete all vehicle types in this category
    const deletedVehicleTypes = await DynamicPricing.deleteMany({ category: categoryName.toUpperCase() });
    
    // Delete the category
    await VehicleCategory.deleteOne({ name: categoryName.toUpperCase() });
    
    // Clear cache
    pricingEngine.clearCache();
    
    res.json({
      success: true,
      message: `Category '${categoryName}' and ${deletedVehicleTypes.deletedCount} vehicle types deleted successfully`
    });
  } catch (error) {
    console.error('❌ Error deleting category:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting category',
      error: error.message
    });
  }
};
