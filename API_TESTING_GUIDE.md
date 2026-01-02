# Dynamic Pricing API - Testing Guide

## Quick Start

Your dynamic pricing system is now **LIVE** and ready to use! 🎉

## Test with cURL Commands

### 1. Calculate Real Price
```bash
curl -X POST http://localhost:3000/api/v1/dynamic-pricing/calculate-price \
-H "Content-Type: application/json" \
-d '{
  "vehicleType": "2W",
  "distance": 8,
  "weather": "clear",
  "traffic": "high",
  "weight": 15,
  "waitingMinutes": 5,
  "helpers": 0,
  "pickupType": "apartment",
  "activeOrders": 20,
  "activeDrivers": 10
}'
```

### 2. View All Vehicle Pricing Configs
```bash
curl http://localhost:3000/api/v1/dynamic-pricing/vehicle-pricing
```

### 3. View Pricing Factors (Toggle Status)
```bash
curl http://localhost:3000/api/v1/dynamic-pricing/pricing-factors
```

### 4. Update 3W Auto Base Fare
```bash
curl -X PUT http://localhost:3000/api/v1/dynamic-pricing/vehicle-pricing/3W \
-H "Content-Type: application/json" \
-d '{
  "baseFare": {
    "amount": 90,
    "currency": "INR"
  }
}'
```

### 5. Toggle Weather Factor OFF
```bash
curl -X PATCH http://localhost:3000/api/v1/dynamic-pricing/pricing-factors/weather/toggle \
-H "Content-Type: application/json" \
-d '{
  "enabled": false
}'
```

### 6. Update Distance Slabs for Mini-Truck
```bash
curl -X PUT http://localhost:3000/api/v1/dynamic-pricing/vehicle-pricing/Mini-Truck \
-H "Content-Type: application/json" \
-d '{
  "distanceSlabs": [
    {
      "minDistance": 0,
      "maxDistance": 2,
      "ratePerKm": 35,
      "minCharge": 180
    },
    {
      "minDistance": 2,
      "maxDistance": 8,
      "ratePerKm": 32,
      "minCharge": 0
    },
    {
      "minDistance": 8,
      "maxDistance": 20,
      "ratePerKm": 30,
      "minCharge": 0
    }
  ]
}'
```

## Test Scenarios

### Scenario 1: Short Trip (5 km)
**Expected**: ₹125-150 for 2W bike
```bash
curl -X POST http://localhost:3000/api/v1/dynamic-pricing/calculate-price \
-H "Content-Type: application/json" \
-d '{
  "vehicleType": "2W",
  "distance": 5,
  "weather": "clear",
  "traffic": "normal",
  "weight": 5,
  "waitingMinutes": 0,
  "helpers": 0,
  "pickupType": "normal",
  "activeOrders": 10,
  "activeDrivers": 15
}'
```

### Scenario 2: Peak Hour with Surge (12 km)
**Expected**: ₹800-1000 for 3W auto (2x surge)
```bash
curl -X POST http://localhost:3000/api/v1/dynamic-pricing/calculate-price \
-H "Content-Type: application/json" \
-d '{
  "vehicleType": "3W",
  "distance": 12,
  "weather": "clear",
  "traffic": "high",
  "weight": 25,
  "waitingMinutes": 10,
  "helpers": 0,
  "pickupType": "apartment",
  "activeOrders": 30,
  "activeDrivers": 10
}'
```

### Scenario 3: Warehouse Pickup (8 km)
**Expected**: ₹700-800 for Mini-Truck
```bash
curl -X POST http://localhost:3000/api/v1/dynamic-pricing/calculate-price \
-H "Content-Type: application/json" \
-d '{
  "vehicleType": "Mini-Truck",
  "distance": 8,
  "weather": "clear",
  "traffic": "normal",
  "weight": 250,
  "waitingMinutes": 20,
  "helpers": 1,
  "pickupType": "warehouse",
  "activeOrders": 15,
  "activeDrivers": 20
}'
```

### Scenario 4: Storm + Traffic (10 km)
**Expected**: ₹1800-2000 for 3W auto (3x surge)
```bash
curl -X POST http://localhost:3000/api/v1/dynamic-pricing/calculate-price \
-H "Content-Type: application/json" \
-d '{
  "vehicleType": "3W",
  "distance": 10,
  "weather": "storm",
  "traffic": "severe",
  "weight": 40,
  "waitingMinutes": 25,
  "helpers": 1,
  "pickupType": "congested",
  "activeOrders": 40,
  "activeDrivers": 8
}'
```

## Admin Operations

### 1. Enable Weather Factor
```bash
curl -X PATCH http://localhost:3000/api/v1/dynamic-pricing/pricing-factors/weather/toggle \
-H "Content-Type: application/json" \
-d '{"enabled": true}'
```

### 2. Update Platform Fee for 2W
```bash
curl -X PUT http://localhost:3000/api/v1/dynamic-pricing/vehicle-pricing/2W \
-H "Content-Type: application/json" \
-d '{
  "platformFee": {
    "type": "percentage",
    "value": 10
  }
}'
```

### 3. Update GST to 5%
```bash
curl -X PUT http://localhost:3000/api/v1/dynamic-pricing/vehicle-pricing/3W \
-H "Content-Type: application/json" \
-d '{
  "gst": {
    "enabled": true,
    "percentage": 5
  }
}'
```

### 4. Update Surge Formula
```bash
curl -X PUT http://localhost:3000/api/v1/dynamic-pricing/pricing-factors \
-H "Content-Type: application/json" \
-d '{
  "surgeFactor": {
    "enabled": true,
    "formula": {
      "baseMultiplier": 1,
      "demandThreshold": 1.2,
      "maxMultiplier": 3.0,
      "increaseRate": 0.1
    }
  }
}'
```

### 5. Update Waiting Charges
```bash
curl -X PUT http://localhost:3000/api/v1/dynamic-pricing/vehicle-pricing/Tempo \
-H "Content-Type: application/json" \
-d '{
  "waitingCharges": {
    "firstFreeMinutes": 5,
    "chargePerMinute": 3
  }
}'
```

## Integration with Booking Flow

### In bookingController.js
```javascript
const PricingEngine = require('../utils/pricingEngine');

// Calculate price before creating booking
const priceData = await PricingEngine.calculatePrice({
  vehicleType: req.body.vehicleType,
  distance: calculatedDistance,
  weather: await getWeatherCondition(pickupLocation),
  traffic: await getTrafficLevel(pickupLocation),
  weight: req.body.weight,
  waitingMinutes: 0,
  helpers: req.body.helpers || 0,
  pickupType: req.body.pickupType || 'normal',
  activeOrders: await countActiveOrders(),
  activeDrivers: await countActiveDrivers(req.body.vehicleType)
});

const booking = new Booking({
  ...req.body,
  totalPrice: priceData.pricing.customerPays,
  riderEarnings: priceData.pricing.riderEarnings,
  platformFee: priceData.pricing.platformFee,
  priceBreakdown: priceData.breakdown,
  factorsApplied: priceData.factorsApplied
});
```

## Current Pricing Setup

### Vehicle Types
- **2W (Bike)**: ₹55 base + ₹14/km (8% platform fee)
- **3W (Auto)**: ₹80 base + ₹25/km (10% platform fee)
- **Mini-Truck**: ₹170 base + ₹30/km (12% platform fee)
- **Tempo**: ₹230 base + ₹52/km (12% platform fee)

### Active Factors
✅ Traffic Factor (Enabled)
✅ Surge Factor (Enabled)
✅ Pickup Complexity (Enabled)
✅ Load Charges (Enabled)
✅ Waiting Charges (Enabled)
❌ Weather Factor (Disabled)
❌ Time Slot Factor (Disabled)
❌ Holiday Factor (Disabled)

### Distance Slabs (All Vehicles)
- **0-2 km**: Higher rate + minimum charge
- **2-8 km**: Standard rate
- **8-20 km**: Slightly reduced rate
- **20+ km**: AI-based pricing (25-50% discount)

## Testing Checklist

- [ ] Test basic price calculation for all vehicle types
- [ ] Verify surge multiplier works (high demand scenario)
- [ ] Test weather conditions (if enabled)
- [ ] Test traffic surcharge (normal, high, severe)
- [ ] Test load charges (different weights)
- [ ] Test waiting charges (different durations)
- [ ] Test helper charges
- [ ] Test pickup complexity charges
- [ ] Test AI pricing for 20+ km trips
- [ ] Toggle factors ON/OFF via API
- [ ] Update vehicle configs via API
- [ ] Verify platform fee calculation
- [ ] Verify rider earnings calculation
- [ ] Test cache invalidation (price updates)

## Next Steps

1. **Weather API Integration**
   - Sign up: https://openweathermap.org/api
   - Implement: `utils/weatherService.js`

2. **Traffic API Integration**
   - Sign up: https://developer.tomtom.com/
   - Implement: `utils/trafficService.js`

3. **Admin Dashboard**
   - Build UI for managing configs
   - Add authentication middleware
   - Create charts for pricing analytics

4. **Mobile App Integration**
   - Show price breakdown to users
   - Display surge multiplier alerts
   - Add price estimation before booking

5. **Monitoring & Analytics**
   - Track average prices per vehicle
   - Monitor surge patterns
   - Analyze rider earnings

## Support

For issues or questions:
- See: `DYNAMIC_PRICING_SYSTEM.md`
- Test: `node scripts/testDynamicPricing.js`
- Reset: `node scripts/initializeDynamicPricing.js`
