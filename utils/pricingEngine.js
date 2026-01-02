/**
 * Dynamic Pricing Calculation Engine
 * Implements Porter/Uber-like 2025 Updated Formula
 * 
 * Total Price = (
 *   Base Fare
 *   + Distance × PerKmRate
 *   + WaitingCharge
 *   + PickupComplexityCharge
 *   + WeatherFactor
 *   + TrafficFactor
 *   + LoadCharge
 * ) × SurgeMultiplier
 */

const DynamicPricing = require('../models/DynamicPricing');
const PricingFactors = require('../models/PricingFactors');

class PricingEngine {
  constructor() {
    this.pricingCache = new Map();
    this.factorsCache = null;
    this.cacheExpiry = 5 * 60 * 1000; // 5 minutes
  }

  /**
   * Main calculation method
   */
  async calculatePrice(params) {
    const {
      vehicleType,
      distance,
      pickupLocation,
      dropLocation,
      pickupComplexity = null,
      weight = 0,
      waitingMinutes = 0,
      helpersRequired = 0,
      numberOfStops = 0,
      weatherCondition = 'clear',
      trafficLevel = 'normal',
      activeOrders = 0,
      activeDrivers = 1
    } = params;

    try {
      // Get pricing configuration for vehicle
      const vehiclePricing = await this.getVehiclePricing(vehicleType);
      if (!vehiclePricing) {
        throw new Error(`Pricing configuration not found for vehicle type: ${vehicleType}`);
      }

      // Get pricing factors configuration
      const pricingFactors = await this.getPricingFactors();
      if (!pricingFactors) {
        throw new Error('Pricing factors configuration not found');
      }

      // 1. Base Fare
      const baseFare = vehiclePricing.baseFare.default;

      // 2. Distance Charge
      const perKmRate = vehiclePricing.getRateForDistance(distance);
      const distanceCharge = distance * perKmRate;

      // 3. Waiting Charge
      const waitingCharge = pricingFactors.waitingChargesFactor.enabled
        ? vehiclePricing.getWaitingCharge(waitingMinutes)
        : 0;

      // 4. Pickup Complexity Charge
      const pickupComplexityCharge = pricingFactors.pickupComplexityFactor.enabled
        ? vehiclePricing.getPickupComplexityCharge(pickupComplexity)
        : 0;

      // 5. Load/Weight Charge
      const loadCharge = pricingFactors.loadChargesFactor.enabled
        ? vehiclePricing.getLoadCharge(weight)
        : 0;

      // 6. Helper Charge
      const helperCharge = vehiclePricing.helperCharges.enabled && helpersRequired > 0
        ? (helpersRequired === 1 
            ? vehiclePricing.helperCharges.oneHelper 
            : vehiclePricing.helperCharges.twoHelpers)
        : 0;

      // 7. Multi-Stop Charges
      const stopCharge = vehiclePricing.getStopCharge(numberOfStops);
      console.log(`📍 Stop charges: ${numberOfStops} stops × ₹${vehiclePricing.stopCharges.perStopCharge} = ₹${stopCharge}`);

      // Calculate subtotal before multipliers
      const subtotal = baseFare + distanceCharge + waitingCharge + pickupComplexityCharge + loadCharge + helperCharge + stopCharge;+ stopCharge;

      // 8. Weather Factor (percentage based)
      const weatherMultiplier = pricingFactors.getWeatherMultiplier(weatherCondition);
      const weatherCharge = subtotal * weatherMultiplier;

      // 9. Traffic Factor (percentage based)
      const trafficMultiplier = pricingFactors.getTrafficMultiplier(trafficLevel);
      const trafficCharge = subtotal * trafficMultiplier;

      // Calculate total before surge
      const totalBeforeSurge = subtotal + weatherCharge + trafficCharge;

      // 9. Surge Multiplier
      const surgeMultiplier = pricingFactors.surgeFactor.enabled
        ? pricingFactors.calculateSurgeMultiplier(activeOrders, activeDrivers)
        : 1.0;

      // Final total with surge
      const totalAmount = Math.round(totalBeforeSurge * surgeMultiplier);

      // 10. Platform Fee Calculation
      const platformFeePercentage = vehiclePricing.platformFee.percentage;
      const platformFee = Math.min(
        Math.round((totalAmount * platformFeePercentage) / 100),
        vehiclePricing.platformFee.maxAmount
      );

      // 11. GST Calculation
      const gstPercentage = vehiclePricing.gst.percentage;
      let gstAmount = 0;
      if (vehiclePricing.gst.applicableOn === 'platformFee') {
        gstAmount = Math.round((platformFee * gstPercentage) / 100);
      } else if (vehiclePricing.gst.applicableOn === 'totalAmount') {
        gstAmount = Math.round((totalAmount * gstPercentage) / 100);
      }

      // 12. Rider Earnings (what driver receives)
      const riderEarnings = totalAmount - platformFee - gstAmount;

      // 13. Customer Display Breakdown (for transparency)
      const displayBaseFare = Math.round((totalAmount * 60) / 100);
      const displayDistanceCharge = Math.round((totalAmount * 25) / 100);
      const displayServiceTax = totalAmount - displayBaseFare - displayDistanceCharge;

      // Build detailed breakdown
      const breakdown = {
        // Final amounts
        totalAmount: totalAmount,
        customerPays: totalAmount,
        riderEarnings: riderEarnings,
        
        // Component breakdown
        components: {
          baseFare: baseFare,
          distanceCharge: distanceCharge,
          perKmRate: perKmRate,
          totalKm: distance,
          waitingCharge: waitingCharge,
          pickupComplexityCharge: pickupComplexityCharge,
          loadCharge: loadCharge,
          helperCharge: helperCharge,
          stopCharge: stopCharge,
          numberOfStops: numberOfStops,
          weatherCharge: weatherCharge,
          trafficCharge: trafficCharge,
          subtotal: subtotal,
          totalBeforeSurge: totalBeforeSurge
        },
        
        // Multipliers applied
        multipliers: {
          surgeMultiplier: surgeMultiplier,
          weatherMultiplier: weatherMultiplier,
          trafficMultiplier: trafficMultiplier
        },
        
        // Platform & taxes
        fees: {
          platformFee: platformFee,
          platformFeePercentage: platformFeePercentage,
          gstAmount: gstAmount,
          gstPercentage: gstPercentage
        },
        
        // Customer-facing breakdown
        displayBreakdown: {
          baseFare: displayBaseFare,
          distanceCharge: displayDistanceCharge,
          serviceTax: displayServiceTax,
          finalAmount: totalAmount
        },
        
        // Metadata
        vehicleType: vehicleType,
        calculatedAt: new Date(),
        factorsApplied: {
          weather: pricingFactors.weatherFactor.enabled,
          traffic: pricingFactors.trafficFactor.enabled,
          surge: pricingFactors.surgeFactor.enabled,
          pickupComplexity: pricingFactors.pickupComplexityFactor.enabled,
          loadCharges: pricingFactors.loadChargesFactor.enabled,
          waitingCharges: pricingFactors.waitingChargesFactor.enabled,
          stopCharges: vehiclePricing.stopCharges.enabled
        }
      };

      return {
        success: true,
        breakdown: breakdown
      };

    } catch (error) {
      console.error('❌ Pricing calculation error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get vehicle pricing configuration
   */
  async getVehiclePricing(vehicleType) {
    const cacheKey = `pricing_${vehicleType}`;
    
    // Check cache
    if (this.pricingCache.has(cacheKey)) {
      const cached = this.pricingCache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheExpiry) {
        return cached.data;
      }
    }

    // Fetch from database - try exact match first, then normalized
    console.log(`🔍 Looking up pricing for vehicleType: "${vehicleType}"`);
    let pricing = await DynamicPricing.findOne({ 
      vehicleType: vehicleType,
      isActive: true 
    });
    
    // If exact match not found, try normalized (for backwards compatibility)
    if (!pricing) {
      const normalized = this.normalizeVehicleType(vehicleType);
      console.log(`⚠️ Exact match not found for "${vehicleType}", trying normalized: "${normalized}"`);
      pricing = await DynamicPricing.findOne({ 
        vehicleType: normalized,
        isActive: true 
      });
    } else {
      console.log(`✅ Found exact match for "${vehicleType}": Base fare ₹${pricing.baseFare.default}`);
    }

    if (pricing) {
      this.pricingCache.set(cacheKey, {
        data: pricing,
        timestamp: Date.now()
      });
    }

    return pricing;
  }

  /**
   * Get pricing factors configuration
   */
  async getPricingFactors() {
    // Check cache
    if (this.factorsCache && Date.now() - this.factorsCache.timestamp < this.cacheExpiry) {
      return this.factorsCache.data;
    }

    // Fetch from database
    const factors = await PricingFactors.findOne({ isActive: true }).sort({ effectiveFrom: -1 });

    if (factors) {
      this.factorsCache = {
        data: factors,
        timestamp: Date.now()
      };
    }

    return factors;
  }

  /**
   * Normalize vehicle type names
   */
  normalizeVehicleType(vehicleType) {
    if (!vehicleType) return 'Truck';
    
    const type = vehicleType.toString().toLowerCase();
    
    if (type.includes('2w') || type.includes('bike') || type.includes('scooter')) {
      return '2W';
    }
    if (type.includes('3w') || type.includes('auto') || type.includes('rickshaw')) {
      return '3W';
    }
    if (type.includes('mini') && type.includes('truck')) {
      return 'Mini-Truck';
    }
    if (type.includes('e-loader') || type.includes('eloader')) {
      return 'E-Loader';
    }
    if (type.includes('tempo')) {
      return 'Tempo';
    }
    if (type.includes('truck')) {
      return 'Truck';
    }
    
    return 'Truck'; // Default fallback
  }

  /**
   * Clear cache
   */
  clearCache() {
    this.pricingCache.clear();
    this.factorsCache = null;
  }
}

// Export singleton instance
module.exports = new PricingEngine();
