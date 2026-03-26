/**
 * Delivery Fee Calculator for FoodTiger
 * 
 * Formula:
 * - Base fee: Rs. 60 (fixed for every order)
 * - Per km rate: Rs. 20
 * - First order: FREE DELIVERY
 * 
 * Example: 2km order → Rs. 60 + (2 × Rs. 20) = Rs. 100
 * Example: 5km order → Rs. 60 + (5 × Rs. 20) = Rs. 160
 */

const Order = require('../models/Order');

// Constants
const BASE_DELIVERY_FEE = 60; // Rs. 60 fixed
const PER_KM_RATE = 20; // Rs. 20 per km
const MAX_DELIVERY_DISTANCE = 15; // Max 15km delivery radius
const AVG_SPEED_KMH = 20; // Average speed in Karachi traffic

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param {number} lat1 - Origin latitude
 * @param {number} lng1 - Origin longitude
 * @param {number} lat2 - Destination latitude
 * @param {number} lng2 - Destination longitude
 * @returns {number} Distance in kilometers
 */
const calculateDistance = (lat1, lng1, lat2, lng2) => {
    if (!lat1 || !lng1 || !lat2 || !lng2) {
        console.warn('Missing coordinates for distance calculation');
        return 0;
    }

    const R = 6371; // Earth's radius in km
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
              Math.sin(dLng / 2) * Math.sin(dLng / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    
    return Math.round(distance * 10) / 10; // Round to 1 decimal place
};

/**
 * Convert degrees to radians
 */
const toRad = (deg) => deg * (Math.PI / 180);

/**
 * Calculate delivery fee based on distance
 * @param {number} distanceKm - Distance in kilometers
 * @returns {object} Fee breakdown
 */
const calculateDeliveryFee = (distanceKm) => {
    if (distanceKm > MAX_DELIVERY_DISTANCE) {
        return {
            success: false,
            error: `Delivery not available beyond ${MAX_DELIVERY_DISTANCE}km`,
            distance: distanceKm,
            baseFee: 0,
            distanceFee: 0,
            totalFee: 0
        };
    }

    const baseFee = BASE_DELIVERY_FEE;
    const distanceFee = Math.round(distanceKm * PER_KM_RATE);
    const totalFee = baseFee + distanceFee;

    return {
        success: true,
        distance: distanceKm,
        baseFee,
        perKmRate: PER_KM_RATE,
        distanceFee,
        totalFee,
        breakdown: {
            base: `Rs. ${baseFee} (fixed)`,
            distance: `Rs. ${distanceFee} (${distanceKm}km × Rs. ${PER_KM_RATE})`,
            total: `Rs. ${totalFee}`
        }
    };
};

/**
 * Check if this is the customer's first order
 * @param {string} customerId - Customer's user ID
 * @returns {Promise<boolean>} True if first order
 */
const isFirstOrder = async (customerId) => {
    try {
        const orderCount = await Order.countDocuments({
            customer: customerId,
            status: { $nin: ['cancelled', 'rejected'] } // Exclude cancelled orders
        });
        
        console.log(`📊 Customer ${customerId} has ${orderCount} previous orders`);
        return orderCount === 0;
    } catch (error) {
        console.error('Error checking first order:', error);
        return false; // Default to not first order if error
    }
};

/**
 * Calculate final delivery fee with first order discount
 * @param {string} customerId - Customer's user ID
 * @param {number} distanceKm - Delivery distance in km
 * @returns {Promise<object>} Final fee calculation
 */
const calculateFinalDeliveryFee = async (customerId, distanceKm) => {
    // Check if delivery is possible
    const feeCalc = calculateDeliveryFee(distanceKm);
    
    if (!feeCalc.success) {
        return feeCalc;
    }

    // Check for first order free delivery
    const isFirst = await isFirstOrder(customerId);
    
    if (isFirst) {
        return {
            ...feeCalc,
            isFirstOrder: true,
            discount: feeCalc.totalFee,
            finalFee: 0,
            message: '🎉 FREE DELIVERY on your first order!'
        };
    }

    return {
        ...feeCalc,
        isFirstOrder: false,
        discount: 0,
        finalFee: feeCalc.totalFee,
        message: `Delivery fee: Rs. ${feeCalc.totalFee}`
    };
};

/**
 * Calculate ETA based on distance
 * @param {number} distanceKm - Distance in kilometers
 * @returns {object} ETA information
 */
const calculateETA = (distanceKm) => {
    if (!distanceKm || distanceKm <= 0) {
        return { duration: 0, arrivalTime: new Date(), distance: 0 };
    }

    // Add preparation time (15 min) + travel time
    const preparationTime = 15; // minutes
    const travelTime = (distanceKm / AVG_SPEED_KMH) * 60; // minutes
    const totalDuration = Math.round(preparationTime + travelTime);

    return {
        distance: Math.round(distanceKm * 1000), // in meters
        duration: totalDuration, // in minutes
        preparationTime,
        travelTime: Math.round(travelTime),
        arrivalTime: new Date(Date.now() + totalDuration * 60000),
        displayText: totalDuration < 60 
            ? `${totalDuration} min` 
            : `${Math.floor(totalDuration / 60)}h ${totalDuration % 60}min`
    };
};

/**
 * Format delivery fee for display
 * @param {object} feeData - Fee calculation result
 * @returns {string} Formatted string
 */
const formatDeliveryFee = (feeData) => {
    if (feeData.finalFee === 0 && feeData.isFirstOrder) {
        return 'FREE DELIVERY 🎉';
    }
    return `Rs. ${feeData.finalFee} (${feeData.distance}km)`;
};

module.exports = {
    calculateDistance,
    calculateDeliveryFee,
    calculateFinalDeliveryFee,
    isFirstOrder,
    calculateETA,
    formatDeliveryFee,
    BASE_DELIVERY_FEE,
    PER_KM_RATE,
    MAX_DELIVERY_DISTANCE
};
