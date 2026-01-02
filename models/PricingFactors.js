const mongoose = require('mongoose');

// Weather condition schema
const weatherConditionSchema = new mongoose.Schema({
  clear: { type: Number, default: 0 }, // 0%
  lightRain: { type: Number, default: 5 }, // +5%
  heavyRain: { type: Number, default: 10 }, // +10%
  storm: { type: Number, default: 20 }, // +20%
  extremeHeat: { type: Number, default: 10 }, // +10%
  extremeCold: { type: Number, default: 10 } // +10%
}, { _id: false });

// Traffic condition schema
const trafficConditionSchema = new mongoose.Schema({
  low: { type: Number, default: 0 }, // 0%
  normal: { type: Number, default: 5 }, // +5%
  high: { type: Number, default: 10 }, // +10%
  severe: { type: Number, default: 20 } // +15% to +25%
}, { _id: false });

// Surge pricing configuration
const surgeConfigSchema = new mongoose.Schema({
  formula: { type: String, default: '(activeOrders / activeDrivers) ^ 0.7' },
  multipliers: {
    low: { type: Number, default: 1.0 },
    medium: { type: Number, default: 1.2 },
    high: { type: Number, default: 1.5 },
    veryHigh: { type: Number, default: 1.9 },
    extreme: { type: Number, default: 2.6 }
  },
  thresholds: {
    medium: { type: Number, default: 1.1 },
    high: { type: Number, default: 1.3 },
    veryHigh: { type: Number, default: 1.6 },
    extreme: { type: Number, default: 2.2 }
  },
  maxMultiplier: { type: Number, default: 3.0 }
}, { _id: false });

// Pricing Factors Toggle & Configuration Schema
const pricingFactorsSchema = new mongoose.Schema(
  {
    // Weather Risk Factor (WRF)
    weatherFactor: {
      enabled: { type: Boolean, default: false },
      conditions: weatherConditionSchema,
      description: { type: String, default: 'Weather-based price adjustment introduced in 2025' }
    },
    
    // Real-Time Traffic Index (RTI)
    trafficFactor: {
      enabled: { type: Boolean, default: true },
      conditions: trafficConditionSchema,
      apiProvider: { type: String, enum: ['google', 'tomtom', 'mapbox', 'none'], default: 'google' },
      apiKey: { type: String },
      description: { type: String, default: 'Real-time traffic-based pricing using Google/TomTom API' }
    },
    
    // Supply-Demand Surge Multiplier
    surgeFactor: {
      enabled: { type: Boolean, default: true },
      config: surgeConfigSchema,
      description: { type: String, default: 'Dynamic surge pricing based on driver availability' }
    },
    
    // Pickup Complexity Factor (PCF)
    pickupComplexityFactor: {
      enabled: { type: Boolean, default: true },
      description: { type: String, default: 'Additional charges for difficult pickup locations' }
    },
    
    // Load/Weight Charges
    loadChargesFactor: {
      enabled: { type: Boolean, default: true },
      description: { type: String, default: 'Weight-based additional charges' }
    },
    
    // Waiting Charges
    waitingChargesFactor: {
      enabled: { type: Boolean, default: true },
      description: { type: String, default: 'Time-based waiting charges after free minutes' }
    },
    
    // Time Slot Pricing (Peak hours)
    timeSlotFactor: {
      enabled: { type: Boolean, default: false },
      peakHours: [
        {
          startTime: { type: String, default: '08:00' },
          endTime: { type: String, default: '10:00' },
          multiplier: { type: Number, default: 1.2 },
          label: { type: String, default: 'Morning Peak' }
        },
        {
          startTime: { type: String, default: '17:00' },
          endTime: { type: String, default: '20:00' },
          multiplier: { type: Number, default: 1.3 },
          label: { type: String, default: 'Evening Peak' }
        }
      ],
      description: { type: String, default: 'Time-based pricing for peak hours' }
    },
    
    // Holiday/Special Day Pricing
    holidayFactor: {
      enabled: { type: Boolean, default: false },
      multiplier: { type: Number, default: 1.5 },
      holidays: [{ type: String }], // Array of date strings
      description: { type: String, default: 'Special pricing for holidays' }
    },
    
    // Global Configuration
    globalSettings: {
      currency: { type: String, default: 'INR' },
      currencySymbol: { type: String, default: '₹' },
      roundingRule: { type: String, enum: ['up', 'down', 'nearest'], default: 'nearest' },
      minimumBookingAmount: { type: Number, default: 50 },
      maximumBookingAmount: { type: Number, default: 50000 }
    },
    
    // Metadata
    isActive: { type: Boolean, default: true },
    version: { type: String, default: '2.0.0' },
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin'
    },
    effectiveFrom: { type: Date, default: Date.now },
    notes: { type: String }
  },
  {
    timestamps: true
  }
);

// Indexes
pricingFactorsSchema.index({ isActive: 1, effectiveFrom: -1 });

// Method to calculate surge multiplier
pricingFactorsSchema.methods.calculateSurgeMultiplier = function(activeOrders, activeDrivers) {
  if (!this.surgeFactor.enabled) return 1.0;
  
  if (activeDrivers === 0) return this.surgeFactor.config.maxMultiplier;
  
  const ratio = activeOrders / activeDrivers;
  const surge = Math.pow(ratio, 0.7);
  
  const config = this.surgeFactor.config;
  const multiplier = Math.max(1.0, surge);
  
  return Math.min(multiplier, config.maxMultiplier);
};

// Method to get weather multiplier
pricingFactorsSchema.methods.getWeatherMultiplier = function(weatherCondition) {
  if (!this.weatherFactor.enabled) return 0;
  
  const conditions = this.weatherFactor.conditions;
  switch(weatherCondition?.toLowerCase()) {
    case 'clear':
      return conditions.clear / 100;
    case 'light_rain':
    case 'lightrain':
      return conditions.lightRain / 100;
    case 'heavy_rain':
    case 'heavyrain':
      return conditions.heavyRain / 100;
    case 'storm':
      return conditions.storm / 100;
    case 'extreme_heat':
    case 'extremeheat':
      return conditions.extremeHeat / 100;
    case 'extreme_cold':
    case 'extremecold':
      return conditions.extremeCold / 100;
    default:
      return 0;
  }
};

// Method to get traffic multiplier
pricingFactorsSchema.methods.getTrafficMultiplier = function(trafficLevel) {
  if (!this.trafficFactor.enabled) return 0;
  
  const conditions = this.trafficFactor.conditions;
  switch(trafficLevel?.toLowerCase()) {
    case 'low':
      return conditions.low / 100;
    case 'normal':
    case 'medium':
      return conditions.normal / 100;
    case 'high':
      return conditions.high / 100;
    case 'severe':
    case 'extreme':
      return conditions.severe / 100;
    default:
      return 0;
  }
};

// Method to check if in peak hours
pricingFactorsSchema.methods.getPeakHourMultiplier = function(currentTime) {
  if (!this.timeSlotFactor.enabled) return 1.0;
  
  const peakHour = this.timeSlotFactor.peakHours.find(slot => {
    const start = slot.startTime;
    const end = slot.endTime;
    return currentTime >= start && currentTime <= end;
  });
  
  return peakHour ? peakHour.multiplier : 1.0;
};

const PricingFactors = mongoose.model('PricingFactors', pricingFactorsSchema);

module.exports = PricingFactors;
