const { isWithinKarachi, validateKarachiAddress } = require('../utils/karachiLocations');
const ErrorResponse = require('../utils/ErrorResponse');

/**
 * Middleware to validate location is within Karachi
 * Use for address creation, order placement, restaurant registration
 */
const validateKarachiLocation = (req, res, next) => {
    const { lat, lng, location, deliveryAddress } = req.body;
    
    // Extract coordinates from various possible locations in request
    let coordinates = null;
    
    if (lat && lng) {
        coordinates = { lat: parseFloat(lat), lng: parseFloat(lng) };
    } else if (location?.coordinates) {
        coordinates = { 
            lat: location.coordinates[1], 
            lng: location.coordinates[0] 
        };
    } else if (deliveryAddress?.lat && deliveryAddress?.lng) {
        coordinates = { 
            lat: deliveryAddress.lat, 
            lng: deliveryAddress.lng 
        };
    } else if (req.body.address?.lat && req.body.address?.lng) {
        coordinates = {
            lat: req.body.address.lat,
            lng: req.body.address.lng
        };
    }
    
    if (!coordinates) {
        return next(new ErrorResponse('Location coordinates are required', 400));
    }
    
    if (!isWithinKarachi(coordinates.lat, coordinates.lng)) {
        return next(new ErrorResponse(
            'FoodTiger is currently available in Karachi only. Please select a location within Karachi.',
            400
        ));
    }
    
    next();
};

/**
 * Middleware to validate restaurant location is within Karachi
 */
const validateRestaurantLocation = (req, res, next) => {
    const { location, address } = req.body;
    
    let coordinates = null;
    
    if (location?.coordinates) {
        coordinates = {
            lat: location.coordinates[1],
            lng: location.coordinates[0]
        };
    } else if (address?.lat && address?.lng) {
        coordinates = {
            lat: address.lat,
            lng: address.lng
        };
    }
    
    if (!coordinates) {
        // Allow creation without location, but validate on update
        return next();
    }
    
    if (!isWithinKarachi(coordinates.lat, coordinates.lng)) {
        return next(new ErrorResponse(
            'Restaurant must be located within Karachi. FoodTiger currently operates in Karachi only.',
            400
        ));
    }
    
    next();
};

/**
 * Middleware to validate delivery address is within Karachi
 */
const validateDeliveryAddress = (req, res, next) => {
    const { deliveryAddress } = req.body;
    
    console.log('📍 validateDeliveryAddress middleware called');
    console.log('📦 deliveryAddress:', deliveryAddress);
    
    if (!deliveryAddress) {
        console.log('❌ Delivery address missing');
        return next(new ErrorResponse('Delivery address is required', 400));
    }
    
    const validation = validateKarachiAddress(deliveryAddress);
    
    if (!validation.valid) {
        console.log('❌ Address validation failed:', validation.error);
        return next(new ErrorResponse(validation.error, 400));
    }
    
    console.log('✅ Address validated, area:', validation.area);
    
    // Attach area name to request for later use
    req.deliveryArea = validation.area;
    
    next();
};

/**
 * Middleware to check if user's saved address is within Karachi
 */
const validateUserAddress = (req, res, next) => {
    const { address } = req.body;
    
    if (!address || !address.lat || !address.lng) {
        return next(new ErrorResponse('Address with coordinates is required', 400));
    }
    
    const validation = validateKarachiAddress(address);
    
    if (!validation.valid) {
        return next(new ErrorResponse(validation.error, 400));
    }
    
    next();
};

module.exports = {
    validateKarachiLocation,
    validateRestaurantLocation,
    validateDeliveryAddress,
    validateUserAddress,
};
