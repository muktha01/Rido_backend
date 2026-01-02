# 🚀 Dynamic Pricing System - 2025 Updated Formula

## Overview

Complete Porter/Uber-like dynamic pricing system with admin-controllable pricing factors. The system calculates prices based on multiple variables including distance, weather, traffic, surge, and more.

## 📐 Pricing Formula

```
Total Price = (
    Base Fare
    + Distance × PerKmRate
    + WaitingCharge
    + PickupComplexityCharge
    + WeatherFactor
    + TrafficFactor
    + LoadCharge
    + HelperCharge
) × SurgeMultiplier
```

## 🏗️ Architecture

### Database Models

1. **DynamicPricing** - Vehicle-specific pricing configuration
   - Base fare (min/max/default)
   - Distance slabs with per-km rates
   - AI-based pricing for long distances (20+ km)
   - Platform fee & GST configuration
   - Waiting charges
   - Load charges
   - Helper charges
   - Pickup complexity charges

2. **PricingFactors** - Global pricing factors with toggle switches
   - Weather Risk Factor (WRF) - ON/OFF
   - Real-Time Traffic Index (RTI) - ON/OFF
   - Supply-Demand Surge - ON/OFF
   - Pickup Complexity Factor - ON/OFF
   - Load Charges - ON/OFF
   - Waiting Charges - ON/OFF
   - Time Slot/Peak Hours - ON/OFF
   - Holiday Pricing - ON/OFF

### Components

- **Pricing Engine** (`utils/pricingEngine.js`) - Core calculation logic
- **Controller** (`controllers/dynamicPricingController.js`) - API endpoints
- **Routes** (`routes/dynamicPricing.js`) - REST API routes

## 🎯 Features

### 1. **Per-Vehicle Pricing**
Each vehicle type has its own configuration:
- **2W (Bike)**: Base ₹55, 8% platform fee
- **3W (Auto)**: Base ₹80, 10% platform fee
- **Mini-Truck**: Base ₹170, 12% platform fee
- **Tempo**: Base ₹230, 12% platform fee

### 2. **Distance-Based Dynamic Slabs**
Example for 2W:
- 0-2 km: ₹12/km
- 2-8 km: ₹14/km
- 8-20 km: ₹16/km
- 20+ km: ₹18-25/km (AI-based)

### 3. **Weather Risk Factor** (Toggle ON/OFF)
- Clear: 0%
- Light Rain: +5%
- Heavy Rain: +10%
- Storm: +20%
- Extreme Heat/Cold: +10%

### 4. **Real-Time Traffic Index** (Toggle ON/OFF)
- Low: 0%
- Normal: +5%
- High: +10%
- Severe: +20%

### 5. **Supply-Demand Surge** (Toggle ON/OFF)
```
Surge = (Active Orders / Active Drivers) ^ 0.7
```
- Low: 1.0x
- Medium: 1.2x
- High: 1.5x
- Very High: 1.9x
- Extreme: 2.6x (max 3.0x)

### 6. **Pickup Complexity Factor** (Toggle ON/OFF)
- Apartment/Society: +₹10-20
- No Parking/Congested: +₹15-30
- Warehouse: +₹25-60
- Remote Location: +₹30-100

### 7. **Waiting Charges** (Toggle ON/OFF)
- First 7 minutes: Free
- After that: ₹3.5/min (bike), ₹4.5/min (auto)

### 8. **Load/Weight Charges** (Toggle ON/OFF)
- 0-10kg: Free
- 10-20kg: ₹20
- 20-35kg: ₹40
- 35kg+: Vehicle-specific pricing

### 9. **Helper Charges** (Toggle ON/OFF)
- 1 Helper: ₹60-100
- 2 Helpers: ₹120-180

## 🛠️ Setup & Installation

### 1. Initialize the System

```bash
cd Ridodrop-Backend
node scripts/initializeDynamicPricing.js
```

This will create:
- Vehicle pricing configurations for 2W, 3W, Mini-Truck, Tempo
- Pricing factors with default settings
- All toggles configured (weather OFF, others ON)

### 2. Test the System

```bash
node scripts/testDynamicPricing.js
```

This runs comprehensive tests with different scenarios:
- Short trips
- Rainy day conditions
- Warehouse pickups
- Peak hour surge
- Long distance trips
- Worst-case scenarios

### 3. Add Routes to Main App

In `app.js`, add:

```javascript
const dynamicPricingRoutes = require('./routes/dynamicPricing');
app.use('/api/v1/dynamic-pricing', dynamicPricingRoutes);
```

## 📡 API Endpoints

### Vehicle Pricing Configuration

```
GET    /api/v1/dynamic-pricing/vehicle-pricing
GET    /api/v1/dynamic-pricing/vehicle-pricing/:vehicleType
POST   /api/v1/dynamic-pricing/vehicle-pricing
PUT    /api/v1/dynamic-pricing/vehicle-pricing/:vehicleType
DELETE /api/v1/dynamic-pricing/vehicle-pricing/:vehicleType
```

### Pricing Factors Configuration

```
GET    /api/v1/dynamic-pricing/pricing-factors
PUT    /api/v1/dynamic-pricing/pricing-factors
PATCH  /api/v1/dynamic-pricing/pricing-factors/:factor/toggle
```

### Price Calculation

```
POST   /api/v1/dynamic-pricing/calculate-price
POST   /api/v1/dynamic-pricing/simulate-price
```

## 🎮 Admin Panel Usage

### 1. Toggle Pricing Factors

**Enable/Disable Weather Pricing:**
```bash
curl -X PATCH http://localhost:3001/api/v1/dynamic-pricing/pricing-factors/weatherFactor/toggle \
  -H "Content-Type: application/json" \
  -d '{"enabled": true}'
```

**Available Factors:**
- `weatherFactor`
- `trafficFactor`
- `surgeFactor`
- `pickupComplexityFactor`
- `loadChargesFactor`
- `waitingChargesFactor`
- `timeSlotFactor`
- `holidayFactor`

### 2. Update Vehicle Pricing

```bash
curl -X PUT http://localhost:3001/api/v1/dynamic-pricing/vehicle-pricing/2W \
  -H "Content-Type: application/json" \
  -d '{
    "baseFare": {
      "min": 50,
      "max": 70,
      "default": 60
    },
    "platformFee": {
      "percentage": 10
    }
  }'
```

### 3. Calculate Price

```bash
curl -X POST http://localhost:3001/api/v1/dynamic-pricing/calculate-price \
  -H "Content-Type: application/json" \
  -d '{
    "vehicleType": "2W",
    "distance": 10,
    "weatherCondition": "heavy_rain",
    "trafficLevel": "high",
    "activeOrders": 20,
    "activeDrivers": 10
  }'
```

### 4. Simulate Multiple Scenarios

```bash
curl -X POST http://localhost:3001/api/v1/dynamic-pricing/simulate-price \
  -H "Content-Type: application/json" \
  -d '{
    "vehicleType": "3W",
    "distance": 15,
    "scenarios": [
      {
        "label": "Normal Conditions",
        "weatherCondition": "clear",
        "trafficLevel": "normal",
        "activeOrders": 10,
        "activeDrivers": 15
      },
      {
        "label": "Peak Hour",
        "weatherCondition": "clear",
        "trafficLevel": "high",
        "activeOrders": 30,
        "activeDrivers": 10
      },
      {
        "label": "Rainy Rush Hour",
        "weatherCondition": "heavy_rain",
        "trafficLevel": "severe",
        "activeOrders": 50,
        "activeDrivers": 5
      }
    ]
  }'
```

## 🔄 Integration with Booking Flow

Update `controllers/bookingController.js`:

```javascript
const pricingEngine = require('../utils/pricingEngine');

// In your booking creation
const pricingResult = await pricingEngine.calculatePrice({
  vehicleType: req.body.vehicleType,
  distance: calculatedDistance,
  pickupComplexity: req.body.pickupComplexity,
  weight: req.body.weight || 0,
  waitingMinutes: 0,
  helpersRequired: req.body.helpersRequired || 0,
  weatherCondition: await getWeatherCondition(pickupLocation), // From weather API
  trafficLevel: await getTrafficLevel(pickupLocation, dropLocation), // From traffic API
  activeOrders: await getActiveOrdersCount(),
  activeDrivers: await getActiveDriversCount()
});

if (pricingResult.success) {
  const breakdown = pricingResult.breakdown;
  
  // Use the calculated price
  booking.price = breakdown.totalAmount;
  booking.feeBreakdown = breakdown;
  booking.platformFee = breakdown.fees.platformFee;
  booking.gstAmount = breakdown.fees.gstAmount;
  booking.riderEarnings = breakdown.riderEarnings;
}
```

## 📊 Price Breakdown Display

The system provides two breakdowns:

### Customer-Facing Display:
```
Base Fare:        ₹120 (60%)
Distance Charge:  ₹50  (25%)
Service Tax:      ₹30  (15%)
----------------------------
Total:            ₹200
```

### Backend/Admin View:
```
Base Fare:              ₹55
Distance (10km × ₹14):  ₹140
Waiting Charge:         ₹10
Weather Surcharge:      ₹20
Traffic Surcharge:      ₹15
Subtotal:               ₹240
Surge (1.5x):           ₹360
----------------------------
Total:                  ₹360
Platform Fee (8%):      -₹29
GST (0%):               ₹0
Rider Earnings:         ₹331
```

## 🎛️ Configuration Examples

### Example 1: Enable Weather Pricing for All Vehicles

```javascript
// Update pricing factors
await PricingFactors.findOneAndUpdate(
  { isActive: true },
  {
    'weatherFactor.enabled': true,
    'weatherFactor.conditions.heavyRain': 15 // Increase to 15%
  }
);
```

### Example 2: Adjust Surge Thresholds

```javascript
await PricingFactors.findOneAndUpdate(
  { isActive: true },
  {
    'surgeFactor.config.thresholds.extreme': 2.0 // Lower threshold for extreme surge
  }
);
```

### Example 3: Update 2W Distance Slabs

```javascript
await DynamicPricing.findOneAndUpdate(
  { vehicleType: '2W' },
  {
    distanceSlabs: [
      { minKm: 0, maxKm: 2, ratePerKm: 15 },
      { minKm: 2, maxKm: 8, ratePerKm: 16 },
      { minKm: 8, maxKm: 20, ratePerKm: 18 }
    ]
  }
);
```

## 🚨 Important Notes

1. **Cache Management**: The pricing engine caches configurations for 5 minutes. Clear cache after updates using `pricingEngine.clearCache()`.

2. **Weather API Integration**: You need to integrate a weather API (OpenWeather, WeatherAPI, etc.) to get real-time weather conditions.

3. **Traffic API Integration**: Integrate Google Maps Traffic API or TomTom Traffic API for real-time traffic data.

4. **Surge Calculation**: Implement a service to track active orders and active drivers in real-time.

5. **Admin Authentication**: Add proper authentication middleware to protect admin endpoints.

## 📈 Next Steps

1. ✅ Test all scenarios
2. ✅ Verify calculations
3. 🔄 Integrate with booking flow
4. 🔄 Add weather API integration
5. 🔄 Add traffic API integration
6. 🔄 Build admin dashboard UI
7. 🔄 Add analytics and reporting
8. 🔄 Implement price history tracking

## 📞 Support

For issues or questions, check:
- Test results: `node scripts/testDynamicPricing.js`
- Logs in database collections: `dynamicpricings` and `pricingfactors`
- API responses for detailed error messages

---

**Version**: 2.0.0  
**Last Updated**: December 2025  
**Status**: ✅ Ready for Production Testing
