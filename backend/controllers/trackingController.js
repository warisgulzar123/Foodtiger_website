const Order = require('../models/Order');
const RiderProfile = require('../models/RiderProfile');
const Restaurant = require('../models/Restaurant');
const ErrorResponse = require('../utils/ErrorResponse');
const asyncHandler = require('../middleware/asyncHandler');
const redis = require('../config/redis');
const axios = require('axios');

// Karachi bounds
const KARACHI_BOUNDS = {
    north: 25.1,
    south: 24.7,
    east: 67.3,
    west: 66.8
};

// @desc    Update rider location (called every 5 seconds)
// @route   POST /api/tracking/rider/location
// @access  Private (Rider)
exports.updateRiderLocation = asyncHandler(async (req, res, next) => {
    const { lat, lng, heading, speed, orderId } = req.body;
    const riderId = req.user._id;

    // Validate Karachi bounds
    if (lat < KARACHI_BOUNDS.south || lat > KARACHI_BOUNDS.north ||
        lng < KARACHI_BOUNDS.west || lng > KARACHI_BOUNDS.east) {
        return next(new ErrorResponse('Location outside Karachi service area', 400));
    }

    // Store in Redis for real-time tracking (expires in 30 seconds if no update)
    const locationData = {
        lat: parseFloat(lat),
        lng: parseFloat(lng),
        heading: heading || 0,
        speed: speed || 0,
        lastUpdate: Date.now()
    };

    // Store rider's current location
    await redis.setex(
        `rider:${riderId}:location`,
        30,
        JSON.stringify(locationData)
    );

    // Add to geo index for nearby queries
    await redis.geoadd(
        'riders:locations',
        parseFloat(lng),
        parseFloat(lat),
        riderId.toString()
    );

    // If rider has active order, update order order's tracking data
    if (orderId) {
        await redis.setex(
            `order:${orderId}:rider_location`,
            30,
            JSON.stringify(locationData)
        );

        // Emit to customer via socket
        const io = req.app.get('io');
        if (io) {
            io.to(`order_${orderId}`).emit('rider_location_update', {
                orderId,
                location: locationData,
                timestamp: Date.now()
            });

            // Also emit to restaurant
            const order = await Order.findById(orderId).select('restaurantId');
            if (order) {
                io.to(`restaurant_${order.restaurantId}`).emit('rider_location_update', {
                    orderId,
                    location: locationData
                });
            }
        }
    }

    // Update in MongoDB for persistence (less frequent)
    await RiderProfile.findOneAndUpdate(
        { userId: riderId },
        {
            $set: {
                location: {
                    type: 'Point',
                    coordinates: [parseFloat(lng), parseFloat(lat)],
                    lastUpdated: new Date()
                },
                'status.lastSeen': new Date()
            }
        }
    );

    res.status(200).json({
        success: true,
        message: 'Location updated'
    });
});

// @desc    Get rider's current location
// @route   GET /api/tracking/rider/:riderId/location
// @access  Private (Customer/Restaurant/Admin)
exports.getRiderLocation = asyncHandler(async (req, res, next) => {
    const { riderId } = req.params;

    // Try Redis first
    const cachedLocation = await redis.get(`rider:${riderId}:location`);

    if (cachedLocation) {
        return res.status(200).json({
            success: true,
            data: {
                ...JSON.parse(cachedLocation),
                source: 'realtime'
            }
        });
    }

    // Fallback to MongoDB
    const riderProfile = await RiderProfile.findOne({ userId: riderId });
    if (!riderProfile) {
        return next(new ErrorResponse('Rider not found', 404));
    }

    res.status(200).json({
        success: true,
        data: {
            lat: riderProfile.location?.coordinates?.[1] || 0,
            lng: riderProfile.location?.coordinates?.[0] || 0,
            lastUpdate: riderProfile.location?.lastUpdated,
            source: 'cached'
        }
    });
});

// @desc    Get order tracking details
// @route   GET /api/tracking/order/:orderId
// @access  Private (Customer)
exports.getOrderTracking = asyncHandler(async (req, res, next) => {
    const { orderId } = req.params;

    const order = await Order.findById(orderId)
        .populate('restaurantId', 'name address location')
        .populate('riderId', 'name phone');

    if (!order) {
        return next(new ErrorResponse('Order not found', 404));
    }

    // Check authorization
    if (order.customerId.toString() !== req.user._id.toString() &&
        order.restaurantId._id.toString() !== req.user.restaurant?._id?.toString() &&
        req.user.role !== 'admin') {
        return next(new ErrorResponse('Not authorized', 403));
    }

    // Get rider's real-time location
    let riderLocation = null;
    if (order.riderId && ['picked_up', 'on_the_way'].includes(order.status)) {
        const cachedLocation = await redis.get(`rider:${order.riderId._id}:location`);
        if (cachedLocation) {
            riderLocation = JSON.parse(cachedLocation);
        }
    }

    // Calculate ETA
    let eta = null;
    if (riderLocation && order.status === 'on_the_way') {
        eta = await calculateETA(
            riderLocation.lat,
            riderLocation.lng,
            order.deliveryAddress.coordinates?.[1],
            order.deliveryAddress.coordinates?.[0]
        );
    }

    // Build status timeline
    const timeline = buildStatusTimeline(order);

    res.status(200).json({
        success: true,
        data: {
            order: {
                id: order._id,
                orderCode: order.orderCode,
                status: order.status,
                items: order.items
            },
            restaurant: {
                name: order.restaurantId.name,
                address: order.restaurantId.address,
                location: order.restaurantId.location
            },
            rider: order.riderId ? {
                name: order.riderId.name,
                phone: order.riderId.phone,
                location: riderLocation
            } : null,
            deliveryAddress: order.deliveryAddress,
            eta,
            timeline,
            status: order.status
        }
    });
});

// @desc    Get directions between two points
// @route   GET /api/tracking/directions
// @access  Private
exports.getDirections = asyncHandler(async (req, res, next) => {
    const { originLat, originLng, destLat, destLng } = req.query;

    // Validate Karachi bounds
    const points = [
        { lat: parseFloat(originLat), lng: parseFloat(originLng) },
        { lat: parseFloat(destLat), lng: parseFloat(destLng) }
    ];

    for (const point of points) {
        if (point.lat < KARACHI_BOUNDS.south || point.lat > KARACHI_BOUNDS.north ||
            point.lng < KARACHI_BOUNDS.west || point.lng > KARACHI_BOUNDS.east) {
            return next(new ErrorResponse('Route outside Karachi service area', 400));
        }
    }

    // Use Google Directions API
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;
    
    if (!apiKey) {
        // Fallback: Return straight-line distance
        const distance = calculateHaversineDistance(
            parseFloat(originLat), parseFloat(originLng),
            parseFloat(destLat), parseFloat(destLng)
        );
        return res.status(200).json({
            success: true,
            data: {
                distance: Math.round(distance * 1000), // meters
                duration: Math.round(distance * 3), // ~3 min per km estimate
                polyline: null,
                steps: []
            }
        });
    }

    try {
        const response = await axios.get(
            `https://maps.googleapis.com/maps/api/directions/json`, {
                params: {
                    origin: `${originLat},${originLng}`,
                    destination: `${destLat},${destLng}`,
                    key: apiKey,
                    mode: 'driving',
                    traffic_model: 'best_guess',
                    departure_time: 'now'
                }
            }
        );

        if (response.data.status !== 'OK') {
            throw new Error(response.data.error_message || 'Directions request failed');
        }

        const route = response.data.routes[0];
        const leg = route.legs[0];

        res.status(200).json({
            success: true,
            data: {
                distance: leg.distance.value,
                duration: leg.duration_in_traffic?.value || leg.duration.value,
                polyline: route.overview_polyline.points,
                steps: leg.steps.map(step => ({
                    instruction: step.html_instructions,
                    distance: step.distance.text,
                    duration: step.duration.text
                }))
            }
        });
    } catch (error) {
        console.error('Directions API error:', error.message);
        // Fallback
        const distance = calculateHaversineDistance(
            parseFloat(originLat), parseFloat(originLng),
            parseFloat(destLat), parseFloat(destLng)
        );
        res.status(200).json({
            success: true,
            data: {
                distance: Math.round(distance * 1000),
                duration: Math.round(distance * 3),
                polyline: null,
                steps: []
            }
        });
    }
});

// @desc    Validate location is within Karachi
// @route   POST /api/tracking/validate-location
// @access  Public
exports.validateLocation = asyncHandler(async (req, res, next) => {
    const { lat, lng } = req.body;

    const isValid = lat >= KARACHI_BOUNDS.south && lat <= KARACHI_BOUNDS.north &&
                    lng >= KARACHI_BOUNDS.west && lng <= KARACHI_BOUNDS.east;

    res.status(200).json({
        success: true,
        data: {
            isValid,
            bounds: KARACHI_BOUNDS,
            city: isValid ? 'Karachi' : null
        }
    });
});

// @desc    Get area name from coordinates (reverse geocoding)
// @route   GET /api/tracking/reverse-geocode
// @access  Public
exports.reverseGeocode = asyncHandler(async (req, res, next) => {
    const { lat, lng } = req.query;

    const apiKey = process.env.GOOGLE_MAPS_API_KEY;

    if (!apiKey) {
        // Fallback: Return Karachi area based on coordinates
        const area = getKarachiArea(parseFloat(lat), parseFloat(lng));
        return res.status(200).json({
            success: true,
            data: {
                address: `${area}, Karachi, Pakistan`,
                area,
                city: 'Karachi'
            }
        });
    }

    try {
        const response = await axios.get(
            `https://maps.googleapis.com/maps/api/geocode/json`, {
                params: {
                    latlng: `${lat},${lng}`,
                    key: apiKey,
                    result_type: 'sublocality|locality'
                }
            }
        );

        if (response.data.status === 'OK' && response.data.results.length > 0) {
            const result = response.data.results[0];
            const components = result.address_components;

            let area = '';
            let city = 'Karachi';

            for (const comp of components) {
                if (comp.types.includes('sublocality_level_1') || comp.types.includes('sublocality')) {
                    area = comp.long_name;
                }
                if (comp.types.includes('locality')) {
                    city = comp.long_name;
                }
            }

            res.status(200).json({
                success: true,
                data: {
                    address: result.formatted_address,
                    area: area || 'Karachi',
                    city
                }
            });
        } else {
            throw new Error('Geocoding failed');
        }
    } catch (error) {
        const area = getKarachiArea(parseFloat(lat), parseFloat(lng));
        res.status(200).json({
            success: true,
            data: {
                address: `${area}, Karachi, Pakistan`,
                area,
                city: 'Karachi'
            }
        });
    }
});

// @desc    Get nearby riders (for admin/restaurant)
// @route   GET /api/tracking/nearby-riders
// @access  Private (Restaurant/Admin)
exports.getNearbyRiders = asyncHandler(async (req, res, next) => {
    const { lat, lng, radius = 5000 } = req.query; // radius in meters

    // Use Redis GEORADIUS
    const riders = await redis.georadius(
        'riders:locations',
        parseFloat(lng),
        parseFloat(lat),
        radius,
        'm',
        'WITHDIST',
        'WITHCOORD',
        'ASC',
        'COUNT', 20
    );

    const ridersData = await Promise.all(
        riders.map(async ([riderId, distance, coords]) => {
            const rider = await RiderProfile.findOne({ userId: riderId })
                .populate('userId', 'name phone avatar');
            
            if (!rider || !rider.documents?.isVerified) return null;

            return {
                id: riderId,
                name: rider.userId?.name,
                phone: rider.userId?.phone,
                avatar: rider.userId?.avatar,
                distance: Math.round(distance),
                location: {
                    lat: coords[1],
                    lng: coords[0]
                },
                isAvailable: !rider.status?.currentOrderId
            };
        })
    );

    const availableRiders = ridersData.filter(r => r && r.isAvailable);

    res.status(200).json({
        success: true,
        count: availableRiders.length,
        data: availableRiders
    });
});

// Helper: Calculate ETA using distance and traffic
async function calculateETA(originLat, originLng, destLat, destLng) {
    const distance = calculateHaversineDistance(originLat, originLng, destLat, destLng);
    
    // Average speed in Karachi traffic: ~20 km/h
    const avgSpeedKmh = 20;
    const durationMinutes = (distance / avgSpeedKmh) * 60;

    return {
        distance: Math.round(distance * 1000), // meters
        duration: Math.round(durationMinutes), // minutes
        arrivalTime: new Date(Date.now() + durationMinutes * 60000)
    };
}

// Helper: Calculate distance using Haversine formula
function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function toRad(deg) {
    return deg * (Math.PI / 180);
}

// Helper: Build status timeline
function buildStatusTimeline(order) {
    const statusLabels = {
        placed: 'Order Placed',
        confirmed: 'Order Confirmed',
        preparing: 'Preparing Your Order',
        ready_for_pickup: 'Ready for Pickup',
        picked_up: 'Rider Picked Up',
        on_the_way: 'On the Way',
        delivered: 'Delivered',
        cancelled: 'Cancelled'
    };

    const timeline = order.statusHistory.map(sh => ({
        status: sh.status,
        label: statusLabels[sh.status] || sh.status,
        timestamp: sh.timestamp,
        note: sh.note,
        completed: true
    }));

    // Add current status if not in history
    const lastStatus = timeline[timeline.length - 1];
    if (!lastStatus || lastStatus.status !== order.status) {
        timeline.push({
            status: order.status,
            label: statusLabels[order.status] || order.status,
            timestamp: new Date(),
            completed: true
        });
    }

    return timeline;
}

// Helper: Get Karachi area from coordinates (rough approximation)
function getKarachiArea(lat, lng) {
    // Simplified area detection based on coordinates
    const areas = [
        { name: 'Clifton', latMin: 24.8, latMax: 24.85, lngMin: 67.0, lngMax: 67.05 },
        { name: 'Defence', latMin: 24.82, latMax: 24.88, lngMin: 67.05, lngMax: 67.12 },
        { name: 'Gulshan-e-Iqbal', latMin: 24.9, latMax: 24.95, lngMin: 67.08, lngMax: 67.15 },
        { name: 'North Nazimabad', latMin: 24.93, latMax: 24.98, lngMin: 67.05, lngMax: 67.1 },
        { name: 'Saddar', latMin: 24.85, latMax: 24.88, lngMin: 67.01, lngMax: 67.05 },
        { name: 'Johar', latMin: 24.9, latMax: 24.95, lngMin: 67.12, lngMax: 67.2 },
        { name: 'Malir', latMin: 24.85, latMax: 24.95, lngMin: 67.18, lngMax: 67.3 },
        { name: 'Gulberg', latMin: 24.92, latMax: 24.96, lngMin: 67.06, lngMax: 67.1 },
        { name: 'Liaquatabad', latMin: 24.9, latMax: 24.93, lngMin: 67.02, lngMax: 67.06 },
        { name: 'PECHS', latMin: 24.87, latMax: 24.9, lngMin: 67.05, lngMax: 67.08 }
    ];

    for (const area of areas) {
        if (lat >= area.latMin && lat <= area.latMax &&
            lng >= area.lngMin && lng <= area.lngMax) {
            return area.name;
        }
    }

    return 'Karachi';
}

module.exports = exports;
