const axios = require('axios');

// API Keys from environment variables
const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY || 'AIzaSyDG48YF2dsvPN0qHX3_vSaTJj6aqg3-Oc4';
const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY || '';

/**
 * Get traffic level from Google Directions API
 * Uses duration_in_traffic to determine real-time traffic conditions
 */
exports.getTrafficLevel = async (origin, destination) => {
  try {
    if (!origin?.latitude || !origin?.longitude || !destination?.latitude || !destination?.longitude) {
      console.warn('Invalid coordinates for traffic API');
      return 'normal';
    }

    const url = `https://maps.googleapis.com/maps/api/directions/json`;
    const response = await axios.get(url, {
      params: {
        origin: `${origin.latitude},${origin.longitude}`,
        destination: `${destination.latitude},${destination.longitude}`,
        key: GOOGLE_MAPS_API_KEY,
        departure_time: 'now',
        traffic_model: 'best_guess'
      },
      timeout: 5000
    });

    if (response.data.status === 'OK' && response.data.routes.length > 0) {
      const leg = response.data.routes[0].legs[0];
      const normalDuration = leg.duration.value; // seconds
      const trafficDuration = leg.duration_in_traffic?.value || normalDuration;
      
      const trafficRatio = trafficDuration / normalDuration;
      
      console.log(`🚦 Traffic Analysis: ${normalDuration}s normal, ${trafficDuration}s with traffic (${trafficRatio.toFixed(2)}x)`);
      
      if (trafficRatio >= 1.5) return 'severe';
      if (trafficRatio >= 1.3) return 'high';
      if (trafficRatio >= 1.1) return 'normal';
      return 'low';
    }
    
    return 'normal'; // Default
  } catch (error) {
    console.error('❌ Traffic API error:', error.message);
    return 'normal'; // Fallback to normal traffic
  }
};

/**
 * Get weather condition from OpenWeatherMap API
 * Maps weather conditions to pricing system categories
 */
exports.getWeatherCondition = async (latitude, longitude) => {
  try {
    if (!OPENWEATHER_API_KEY) {
      console.warn('⚠️ OpenWeather API key not configured, using default weather');
      return 'clear';
    }

    if (!latitude || !longitude) {
      console.warn('Invalid coordinates for weather API');
      return 'clear';
    }

    const url = `https://api.openweathermap.org/data/2.5/weather`;
    const response = await axios.get(url, {
      params: {
        lat: latitude,
        lon: longitude,
        appid: OPENWEATHER_API_KEY
      },
      timeout: 5000
    });

    const weather = response.data.weather[0];
    const condition = weather.main.toLowerCase();
    const description = weather.description.toLowerCase();
    const temp = response.data.main.temp - 273.15; // Convert Kelvin to Celsius
    
    console.log(`🌤️ Weather: ${weather.main} - ${weather.description}, ${temp.toFixed(1)}°C`);
    
    // Map to pricing system categories
    if (condition.includes('clear') || condition.includes('sun')) return 'clear';
    
    if (condition.includes('rain')) {
      if (description.includes('light') || description.includes('drizzle')) return 'lightRain';
      if (description.includes('heavy') || description.includes('extreme')) return 'heavyRain';
      return 'lightRain';
    }
    
    if (condition.includes('storm') || condition.includes('thunder')) return 'storm';
    
    if (condition.includes('snow') || temp < 5) return 'extremeCold';
    
    if (temp > 40) return 'extremeHeat';
    
    return 'clear';
  } catch (error) {
    console.error('❌ Weather API error:', error.message);
    return 'clear'; // Fallback to clear weather
  }
};

/**
 * Get real-time active orders and drivers count for surge calculation
 */
exports.getActiveOrdersDriversCount = async () => {
  try {
    const Booking = require('../models/Booking');
    const Rider = require('../models/RiderSchema');
    
    const [activeOrders, activeDrivers] = await Promise.all([
      Booking.countDocuments({ 
        status: { $in: ['pending', 'accepted', 'ongoing', 'confirmed'] }
      }),
      Rider.countDocuments({ 
        isOnline: true,
        status: 'active'
      })
    ]);
    
    console.log(`🚗 Active: ${activeOrders} orders, ${activeDrivers} drivers (Ratio: ${(activeOrders/activeDrivers).toFixed(2)})`);
    
    return { 
      activeOrders: activeOrders || 1, // Minimum 1 to avoid division by zero
      activeDrivers: activeDrivers || 1 
    };
  } catch (error) {
    console.error('❌ Error getting active counts:', error.message);
    return { activeOrders: 10, activeDrivers: 15 }; // Fallback defaults
  }
};

/**
 * Get all dynamic pricing factors at once (for optimization)
 */
exports.getAllPricingFactors = async (pickupLocation, dropLocation) => {
  try {
    console.log('\n🔄 Fetching real-time pricing factors...');
    
    const [traffic, weather, counts] = await Promise.all([
      this.getTrafficLevel(pickupLocation, dropLocation),
      this.getWeatherCondition(pickupLocation?.latitude, pickupLocation?.longitude),
      this.getActiveOrdersDriversCount()
    ]);

    console.log('✅ All pricing factors fetched successfully\n');
    
    return {
      traffic,
      weather,
      activeOrders: counts.activeOrders,
      activeDrivers: counts.activeDrivers
    };
  } catch (error) {
    console.error('❌ Error fetching pricing factors:', error.message);
    return {
      traffic: 'normal',
      weather: 'clear',
      activeOrders: 10,
      activeDrivers: 15
    };
  }
};

module.exports = exports;
