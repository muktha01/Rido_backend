# 🌤️ Weather & Traffic API Integration Guide

## ✅ What Was Updated

### **Backend Files:**
1. **`/utils/externalApis.js`** (NEW) - External API integration utility
   - `getTrafficLevel()` - Fetches real-time traffic from Google Maps
   - `getWeatherCondition()` - Fetches weather from OpenWeatherMap
   - `getActiveOrdersDriversCount()` - Real-time surge calculation
   - `getAllPricingFactors()` - Fetches all factors at once

2. **`/controllers/dynamicPricingController.js`** (UPDATED)
   - Auto-fetches traffic when pickup/drop locations provided
   - Auto-fetches weather from pickup location
   - Auto-fetches active orders/drivers for surge
   - Falls back to defaults if APIs fail

3. **`/.env`** (UPDATED)
   - Added `GOOGLE_MAPS_API_KEY`
   - Added `OPENWEATHER_API_KEY` placeholder

### **Frontend Files:**
1. **`/New-Customer-App/screens/SelectVehicleScreen.js`** (UPDATED)
   - Now sends `pickupLocation` and `dropLocation` to backend
   - Backend automatically fetches real-time traffic & weather

---

## 🔑 Required API Keys

### **1. Google Maps API (Already Have ✅)**

**Current Key:** `AIzaSyDG48YF2dsvPN0qHX3_vSaTJj6aqg3-Oc4`

**What You Need to Do:**
1. Go to: https://console.cloud.google.com/
2. Select your project
3. Navigate to "APIs & Services" → "Library"
4. Search for "Distance Matrix API"
5. Click "Enable"

**No new key needed** - Your existing key will work!

**Pricing:**
- First $200/month FREE
- Directions API (with traffic): $5 per 1,000 requests
- Within free tier for 40,000 requests/month

---

### **2. OpenWeatherMap API (Need to Sign Up)**

**Steps:**
1. Go to: https://openweathermap.org/api
2. Click "Sign Up" (free account)
3. Verify your email
4. Go to: https://home.openweathermap.org/api_keys
5. Copy your API key
6. Update `.env` file:
   ```
   OPENWEATHER_API_KEY=your_actual_key_here
   ```

**Free Tier:**
- 1,000 calls/day
- 60 calls/minute
- Perfect for testing!

**Pricing:**
- Free: 1,000 calls/day
- Startup ($40/month): 100,000 calls/day
- Developer ($120/month): 1M calls/day

---

## 🚀 How It Works Now

### **Before (Manual Input):**
```javascript
// Customer app sent static values
{
  weather: "clear",        // Always same
  traffic: "normal",       // Always same
  activeOrders: 10,        // Hardcoded
  activeDrivers: 15        // Hardcoded
}
```

### **After (Real-Time):**
```javascript
// Customer app sends locations
{
  pickupLocation: { latitude: 12.97, longitude: 77.59 },
  dropLocation: { latitude: 12.99, longitude: 77.61 }
}

// Backend automatically fetches:
🚦 Traffic: "high" (from Google Directions API)
🌤️ Weather: "lightRain" (from OpenWeather API)
🚗 Active: 25 orders, 15 drivers (from database)

// Result: Dynamic pricing with real conditions!
```

---

## 📊 API Call Flow

```
1. Customer selects vehicle
   ↓
2. App sends: vehicleType + distance + locations
   ↓
3. Backend fetches (parallel):
   - Google Maps → Traffic level
   - OpenWeather → Weather condition  
   - Database → Active orders/drivers
   ↓
4. Pricing engine calculates:
   Base + Distance + Traffic% + Weather% + Surge
   ↓
5. Returns: Total price with full breakdown
```

---

## 🧪 Testing

### **Test 1: Check Traffic Integration**
```bash
curl -X POST http://localhost:3001/api/v1/dynamic-pricing/calculate-price \
-H "Content-Type: application/json" \
-d '{
  "vehicleType": "3W",
  "distance": 15,
  "pickupLocation": {"latitude": 12.9716, "longitude": 77.5946},
  "dropLocation": {"latitude": 13.0067, "longitude": 77.6947}
}'
```

**Expected Console Output:**
```
🚦 Traffic Analysis: 900s normal, 1350s with traffic (1.5x)
🚦 Auto-detected traffic level: high
🌤️ Weather: Clear - clear sky, 28.5°C
🌤️ Auto-detected weather: clear
🚗 Active: 15 orders, 20 drivers
✅ Price calculated: 850
```

### **Test 2: Weather API**
```bash
# Backend will automatically use OpenWeather API
# Check console logs for weather detection
```

### **Test 3: Surge Calculation**
```bash
# Create some test bookings to increase active orders
# Watch surge multiplier increase in response
```

---

## 💰 Cost Estimates

### **For 1,000 Bookings/Day (30,000/month):**

| Service | API | Calls | Monthly Cost |
|---------|-----|-------|--------------|
| Google Maps | Directions (Traffic) | 30,000 | FREE* |
| OpenWeather | Current Weather | 30,000 | FREE** |
| **Total** | | **60,000** | **$0** |

*Within $200 free tier (covers 40,000 requests)
**Within free tier (1,000/day = 30,000/month)

### **For 5,000 Bookings/Day (150,000/month):**

| Service | API | Calls | Monthly Cost |
|---------|-----|-------|--------------|
| Google Maps | Directions | 150,000 | ~$550 |
| OpenWeather | Current Weather | 150,000 | $40 |
| **Total** | | **300,000** | **~$590** |

---

## ⚙️ Configuration Options

### **Disable Auto-Fetch (Use Manual Values)**

If you want to control traffic/weather manually:

```javascript
// In calculatePrice request, include:
{
  weather: "lightRain",  // Backend won't override
  traffic: "high",       // Backend won't override
  // Backend will still respect your values
}
```

### **Fallback Behavior**

If APIs fail:
- Traffic: Falls back to "normal"
- Weather: Falls back to "clear"  
- Surge: Uses default 10 orders, 15 drivers
- **Pricing continues to work!**

---

## 🎯 Next Steps

### **Immediate (Before Production):**
1. ✅ Enable Distance Matrix API in Google Console
2. ✅ Sign up for OpenWeatherMap
3. ✅ Add OpenWeather API key to `.env`
4. ✅ Test with real locations
5. ✅ Monitor console logs

### **Optional Enhancements:**
1. Cache weather data (5-10 minutes)
2. Cache traffic data (2-3 minutes)
3. Add weather icons in customer app
4. Show traffic badge (🔴 High Traffic)
5. Analytics dashboard for surge patterns

---

## 📝 Environment Variables Reference

```env
# Required
GOOGLE_MAPS_API_KEY=AIzaSyDG48YF2dsvPN0qHX3_vSaTJj6aqg3-Oc4
OPENWEATHER_API_KEY=your_key_here

# Optional (for production)
NODE_ENV=production
API_TIMEOUT=5000
ENABLE_TRAFFIC_API=true
ENABLE_WEATHER_API=true
```

---

## 🐛 Troubleshooting

### **"Traffic API error"**
- Check if Distance Matrix API is enabled
- Verify Google Maps API key is correct
- Check API quota limits

### **"Weather API error"**  
- Verify OpenWeather API key is valid
- Check if key is activated (takes ~10 minutes)
- Ensure free tier limit not exceeded

### **"No surge calculation"**
- Check database has Booking and Driver models
- Verify isOnline/isAvailable fields exist
- Check console logs for active counts

---

## ✅ Success Indicators

You'll know it's working when you see:

```
🚦 Traffic Analysis: 900s normal, 1350s with traffic (1.5x)
🚦 Auto-detected traffic level: high
🌤️ Weather: Rain - light rain, 25.3°C
🌤️ Auto-detected weather: lightRain
🚗 Active: 25 orders, 15 drivers (Ratio: 1.67)
✅ Price calculated: 950
```

**Real-time dynamic pricing is now active!** 🎉
