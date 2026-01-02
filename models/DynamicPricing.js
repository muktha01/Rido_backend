const mongoose = require('mongoose');

// Distance slab schema for dynamic pricing per KM range
const distanceSlabSchema = new mongoose.Schema({
  minKm: { type: Number, required: true },
  maxKm: { type: Number, required: true },
  ratePerKm: { type: Number, required: true },
  description: { type: String }
}, { _id: false });

// Load charge schema for weight-based pricing
const loadChargeSchema = new mongoose.Schema({
  minKg: { type: Number, required: true },
  maxKg: { type: Number, required: true },
  charge: { type: Number, required: true },
  description: { type: String }
}, { _id: false });

// Pickup complexity charges
const pickupComplexitySchema = new mongoose.Schema({
  apartment: { type: Number, default: 10 },
  noParking: { type: Number, default: 15 },
  warehouse: { type: Number, default: 25 },
  remoteLocation: { type: Number, default: 30 }
}, { _id: false });

// Dynamic Pricing Configuration Schema - One per vehicle subtype
const dynamicPricingSchema = new mongoose.Schema(
  {
    vehicleType: {
      type: String,
      required: true,
      unique: true,
      // Full identifier: e.g., "2W-Bike", "3W-Auto", "Tempo-10ft"
    },
    category: {
      type: String,
      required: true,
      index: true,
      // Main category: "2W", "3W", "Mini-Truck", "Tempo", "Truck", "E-Loader"
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VehicleCategory',
      index: true
    },
    subType: {
      type: String,
      required: true,
      // Subtype name: "Bike", "Scooter", "Auto", "407", "10ft", etc.
    },
    displayName: {
      type: String,
      required: true,
      // Display in UI: e.g., "Bike (2-Wheeler)", "Auto (3-Wheeler)"
    },
    
    // Base Fare Configuration
    baseFare: {
      min: { type: Number, required: true },
      max: { type: Number, required: true },
      default: { type: Number, required: true }
    },
    
    // Distance-based dynamic slabs
    distanceSlabs: {
      type: [distanceSlabSchema],
      required: true,
      validate: {
        validator: function(slabs) {
          return slabs && slabs.length > 0;
        },
        message: 'At least one distance slab is required'
      }
    },
    
    // AI-based pricing for long distances (20+ km)
    aiPricing: {
      enabled: { type: Boolean, default: true },
      minKm: { type: Number, default: 20 },
      minRate: { type: Number, required: true },
      maxRate: { type: Number, required: true }
    },
    
    // Platform Fee Configuration
    platformFee: {
      percentage: { type: Number, required: true, min: 0, max: 50 },
      minAmount: { type: Number, default: 0 },
      maxAmount: { type: Number, default: 1000 }
    },
    
    // GST Configuration (per vehicle)
    gst: {
      percentage: { type: Number, required: true, min: 0, max: 30 },
      applicableOn: { 
        type: String, 
        enum: ['platformFee', 'totalAmount', 'none'], 
        default: 'platformFee' 
      }
    },
    
    // Waiting Charges Configuration
    waitingCharges: {
      enabled: { type: Boolean, default: true },
      freeMinutes: { type: Number, default: 7 },
      chargePerMinute: { type: Number, required: true }
    },
    
    // Load/Weight Charges Configuration
    loadCharges: {
      enabled: { type: Boolean, default: true },
      slabs: [loadChargeSchema]
    },
    
    // Helper Charges
    helperCharges: {
      enabled: { type: Boolean, default: true },
      oneHelper: { type: Number, default: 60 },
      twoHelpers: { type: Number, default: 120 }
    },
    
    // Multi-Drop Charges Configuration
    stopCharges: {
      enabled: { type: Boolean, default: true },
      perStopCharge: { type: Number, default: 15 },
      maxStops: { type: Number, default: 10 },
      freeStops: { type: Number, default: 0 },
      description: { type: String, default: 'Additional charge per drop location (excluding pickup)' }
    },
    
    // Pickup Complexity Factor
    pickupComplexity: {
      enabled: { type: Boolean, default: true },
      charges: pickupComplexitySchema
    },
    
    // Vehicle Capacity
    capacity: {
      maxWeight: { type: Number }, // in kg
      maxVolume: { type: Number }, // in cubic meters
      description: { type: String }
    },
    
    // Status and metadata
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 }, // For ordering subtypes within category
    version: { type: String, default: '1.0.0' },
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin'
    },
    notes: { type: String }
  },
  {
    timestamps: true
  }
);

// Indexes
dynamicPricingSchema.index({ vehicleType: 1, isActive: 1 });
dynamicPricingSchema.index({ category: 1, sortOrder: 1 }); // For grouping and ordering

// Method to get rate for specific distance
dynamicPricingSchema.methods.getRateForDistance = function(distance) {
  // Check if AI pricing applies
  if (this.aiPricing.enabled && distance >= this.aiPricing.minKm) {
    // Simple AI-based calculation - can be enhanced with ML model
    const baseRate = this.aiPricing.minRate;
    const maxRate = this.aiPricing.maxRate;
    const excessKm = distance - this.aiPricing.minKm;
    const rate = baseRate + (excessKm * 0.5); // Increases by ₹0.5 per km
    return Math.min(rate, maxRate);
  }
  
  // Find applicable distance slab
  const slab = this.distanceSlabs.find(s => distance >= s.minKm && distance <= s.maxKm);
  return slab ? slab.ratePerKm : this.distanceSlabs[this.distanceSlabs.length - 1].ratePerKm;
};

// Method to calculate load charge
dynamicPricingSchema.methods.getLoadCharge = function(weight) {
  if (!this.loadCharges.enabled || !weight) return 0;
  
  const slab = this.loadCharges.slabs.find(s => weight >= s.minKg && weight <= s.maxKg);
  return slab ? slab.charge : 0;
};

// Method to calculate pickup complexity charge
dynamicPricingSchema.methods.getPickupComplexityCharge = function(complexityType) {
  if (!this.pickupComplexity.enabled) return 0;
  
  const charges = this.pickupComplexity.charges;
  switch(complexityType?.toLowerCase()) {
    case 'apartment':
    case 'society':
      return charges.apartment || 10;
    case 'no_parking':
    case 'congested':
      return charges.noParking || 15;
    case 'warehouse':
      return charges.warehouse || 25;
    case 'remote':
      return charges.remoteLocation || 30;
    default:
      return 0;
  }
};

// Method to calculate waiting charge
dynamicPricingSchema.methods.getWaitingCharge = function(totalMinutes) {
  if (!this.waitingCharges.enabled || !totalMinutes) return 0;
  
  const chargeableMinutes = Math.max(0, totalMinutes - this.waitingCharges.freeMinutes);
  return chargeableMinutes * this.waitingCharges.chargePerMinute;
};

// Method to calculate stop charges
dynamicPricingSchema.methods.getStopCharge = function(numberOfStops) {
  if (!this.stopCharges.enabled || !numberOfStops) return 0;
  
  const chargeableStops = Math.max(0, numberOfStops - this.stopCharges.freeStops);
  return Math.min(chargeableStops, this.stopCharges.maxStops) * this.stopCharges.perStopCharge;
};

const DynamicPricing = mongoose.model('DynamicPricing', dynamicPricingSchema);

module.exports = DynamicPricing;
