const express = require('express');
const router = express.Router();
const dynamicPricingController = require('../controllers/dynamicPricingController');

// Category Management Routes
router.get('/categories', dynamicPricingController.getCategories);
router.get('/categories-simple', dynamicPricingController.getCategoriesSimple); // Simple categories for partner app
router.get('/categories/:category/types', dynamicPricingController.getVehicleTypesByCategory); // Vehicle types by category
router.post('/categories', dynamicPricingController.createCategory);
router.delete('/categories/:categoryName', dynamicPricingController.deleteCategory);
router.post('/categories/:category/types', dynamicPricingController.createVehicleTypeInCategory);

// Vehicle Pricing Configuration Routes
router.get('/vehicle-pricing', dynamicPricingController.getAllVehiclePricing);
router.get('/vehicle-pricing/:vehicleType', dynamicPricingController.getVehiclePricing);
router.post('/vehicle-pricing', dynamicPricingController.createVehiclePricing);
router.put('/vehicle-pricing/:vehicleType', dynamicPricingController.updateVehiclePricing);
router.delete('/vehicle-pricing/:vehicleType', dynamicPricingController.deleteVehiclePricing);

// Customer App Routes
router.get('/booking/vehicle-types', dynamicPricingController.getVehicleTypesForBooking);

// Pricing Factors Configuration Routes
router.get('/pricing-factors', dynamicPricingController.getPricingFactors);
router.put('/pricing-factors', dynamicPricingController.updatePricingFactors);
router.patch('/pricing-factors/:factor/toggle', dynamicPricingController.togglePricingFactor);

// Price Calculation & Testing Routes
router.post('/calculate-price', dynamicPricingController.calculatePrice);
router.post('/simulate-price', dynamicPricingController.simulatePrice);

module.exports = router;
