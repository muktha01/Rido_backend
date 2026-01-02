/**
 * Platform Fee Calculator
 * Calculates platform commission and rider earnings
 */

// Default platform fee configuration
const DEFAULT_PLATFORM_FEE_PERCENTAGE = 10; // 10% commission
const DEFAULT_MIN_PLATFORM_FEE = 5; // Minimum ₹5
const DEFAULT_MAX_PLATFORM_FEE = 50; // Maximum ₹50 per booking

// Fee structure based on vehicle type (can be customized)
const VEHICLE_TYPE_FEE = {
  'two-wheeler': {
    percentage: 8,
    minFee: 3,
    maxFee: 30
  },
  'three-wheeler': {
    percentage: 10,
    minFee: 5,
    maxFee: 40
  },
  'mini-truck': {
    percentage: 10,
    minFee: 10,
    maxFee: 60
  },
  'pickup': {
    percentage: 12,
    minFee: 15,
    maxFee: 80
  },
  'truck': {
    percentage: 12,
    minFee: 20,
    maxFee: 100
  },
  'tempo': {
    percentage: 10,
    minFee: 10,
    maxFee: 70
  }
};

/**
 * Calculate platform fee for a booking
 * @param {Number} totalFare - Total booking fare
 * @param {String} vehicleType - Type of vehicle
 * @param {Object} options - Additional options
 * @returns {Object} Fee breakdown
 */
function calculatePlatformFee(totalFare, vehicleType = null, options = {}) {
  if (!totalFare || totalFare <= 0) {
    return {
      totalFare: 0,
      platformFee: 0,
      riderEarning: 0,
      feePercentage: 0
    };
  }

  // Get fee structure based on vehicle type
  let feeStructure = VEHICLE_TYPE_FEE[vehicleType?.toLowerCase()] || {
    percentage: options.percentage || DEFAULT_PLATFORM_FEE_PERCENTAGE,
    minFee: options.minFee || DEFAULT_MIN_PLATFORM_FEE,
    maxFee: options.maxFee || DEFAULT_MAX_PLATFORM_FEE
  };

  // Calculate percentage-based fee
  let platformFee = (totalFare * feeStructure.percentage) / 100;

  // Apply min/max limits
  if (platformFee < feeStructure.minFee) {
    platformFee = feeStructure.minFee;
  } else if (platformFee > feeStructure.maxFee) {
    platformFee = feeStructure.maxFee;
  }

  // Round to 2 decimal places
  platformFee = Math.round(platformFee * 100) / 100;

  // Calculate rider earning
  const riderEarning = totalFare - platformFee;

  return {
    totalFare: Math.round(totalFare * 100) / 100,
    platformFee: Math.round(platformFee * 100) / 100,
    riderEarning: Math.round(riderEarning * 100) / 100,
    feePercentage: feeStructure.percentage,
    feeStructure: {
      percentage: feeStructure.percentage,
      minFee: feeStructure.minFee,
      maxFee: feeStructure.maxFee
    }
  };
}

/**
 * Calculate fee for multiple bookings
 * @param {Array} bookings - Array of booking objects with totalFare and vehicleType
 * @returns {Object} Aggregated fee breakdown
 */
function calculateBulkPlatformFee(bookings = []) {
  let totalFare = 0;
  let totalPlatformFee = 0;
  let totalRiderEarning = 0;

  bookings.forEach(booking => {
    const result = calculatePlatformFee(booking.totalFare, booking.vehicleType);
    totalFare += result.totalFare;
    totalPlatformFee += result.platformFee;
    totalRiderEarning += result.riderEarning;
  });

  return {
    totalBookings: bookings.length,
    totalFare: Math.round(totalFare * 100) / 100,
    totalPlatformFee: Math.round(totalPlatformFee * 100) / 100,
    totalRiderEarning: Math.round(totalRiderEarning * 100) / 100,
    averageFeePercentage: totalFare > 0 ? Math.round((totalPlatformFee / totalFare) * 100 * 100) / 100 : 0
  };
}

/**
 * Calculate rider's net earning after platform fee
 * @param {Number} totalFare - Total booking fare
 * @param {String} vehicleType - Type of vehicle
 * @returns {Number} Net rider earning
 */
function calculateRiderEarning(totalFare, vehicleType = null) {
  const result = calculatePlatformFee(totalFare, vehicleType);
  return result.riderEarning;
}

/**
 * Get fee structure for a specific vehicle type
 * @param {String} vehicleType - Type of vehicle
 * @returns {Object} Fee structure
 */
function getFeeStructure(vehicleType) {
  return VEHICLE_TYPE_FEE[vehicleType?.toLowerCase()] || {
    percentage: DEFAULT_PLATFORM_FEE_PERCENTAGE,
    minFee: DEFAULT_MIN_PLATFORM_FEE,
    maxFee: DEFAULT_MAX_PLATFORM_FEE
  };
}

/**
 * Calculate estimated earnings for a fare
 * Useful for showing riders estimated earnings before accepting booking
 * @param {Number} estimatedFare - Estimated booking fare
 * @param {String} vehicleType - Type of vehicle
 * @returns {Object} Estimated earnings breakdown
 */
function estimateEarnings(estimatedFare, vehicleType = null) {
  const result = calculatePlatformFee(estimatedFare, vehicleType);
  return {
    estimatedFare: result.totalFare,
    platformFee: result.platformFee,
    youWillEarn: result.riderEarning,
    feePercentage: result.feePercentage,
    note: `Platform fee: ${result.feePercentage}% (₹${result.platformFee})`
  };
}

/**
 * Calculate withdrawal processing fee
 * @param {Number} withdrawalAmount - Amount to withdraw
 * @returns {Object} Withdrawal fee breakdown
 */
function calculateWithdrawalFee(withdrawalAmount) {
  // Currently no processing fee, but can be configured
  const processingFee = 0;
  const netAmount = withdrawalAmount - processingFee;

  return {
    requestedAmount: withdrawalAmount,
    processingFee,
    netAmount,
    note: processingFee === 0 ? 'No processing fee' : `Processing fee: ₹${processingFee}`
  };
}

/**
 * Validate if platform fee calculation is correct
 * @param {Number} totalFare - Total fare
 * @param {Number} platformFee - Calculated platform fee
 * @param {Number} riderEarning - Calculated rider earning
 * @returns {Boolean} Validation result
 */
function validateFeeCalculation(totalFare, platformFee, riderEarning) {
  const sum = Math.round((platformFee + riderEarning) * 100) / 100;
  const roundedFare = Math.round(totalFare * 100) / 100;
  
  // Allow 0.01 difference due to rounding
  return Math.abs(sum - roundedFare) <= 0.01;
}

module.exports = {
  calculatePlatformFee,
  calculateBulkPlatformFee,
  calculateRiderEarning,
  getFeeStructure,
  estimateEarnings,
  calculateWithdrawalFee,
  validateFeeCalculation,
  VEHICLE_TYPE_FEE,
  DEFAULT_PLATFORM_FEE_PERCENTAGE
};
