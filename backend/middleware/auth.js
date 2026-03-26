const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const ErrorResponse = require('../utils/ErrorResponse');

// Protect routes - verify JWT
exports.protect = async (req, res, next) => {
    let token;

    // Check Authorization header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
        console.log('AUTH_MODE: Bearer Token');
    }
    // Check cookie
    else if (req.cookies && req.cookies.token) {
        token = req.cookies.token;
        console.log('AUTH_MODE: Cookie Token');
    }

    if (!token) {
        console.log('AUTH_FAILURE: No token found in request');
        return next(new ErrorResponse('Not authorized to access this route', 401));
    }

    try {
        console.log('AUTH_DEBUG: Verifying token with secret:', process.env.JWT_SECRET?.substring(0, 5) + '...');
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        console.log('AUTH_DEBUG: Token decoded for user ID:', decoded.id);

        req.user = await User.findById(decoded.id).select('-password');

        if (!req.user) {
            console.log('AUTH_FAILURE: User not found in DB for ID:', decoded.id);
            return next(new ErrorResponse('User no longer exists', 401));
        }

        console.log(`AUTH_SUCCESS: User authenticated - ${req.user.email} (${req.user.role})`);
        next();
    } catch (err) {
        console.log('AUTH_FAILURE: Token verification failed:', err.message);
        return next(new ErrorResponse('Not authorized to access this route', 401));
    }
};

// Role-based authorization
exports.authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return next(
                new ErrorResponse(
                    `Role '${req.user.role}' is not authorized to access this route`,
                    403
                )
            );
        }
        next();
    };
};

// Check if restaurant is approved (for restaurant role)
exports.requireRestaurantApproval = async (req, res, next) => {
    if (req.user.role !== 'restaurant') {
        return next();
    }

    try {
        // Use 'owner' field (matches Restaurant model)
        const restaurant = await Restaurant.findOne({ owner: req.user._id });

        if (!restaurant) {
            return next(new ErrorResponse('Restaurant profile not found. Please complete registration.', 403));
        }

        // Draft status - needs to complete profile
        if (restaurant.status === 'draft') {
            return next(new ErrorResponse(
                'Please complete your restaurant profile to continue.',
                403
            ));
        }

        if (restaurant.status === 'pending') {
            return next(new ErrorResponse(
                'Your restaurant account is under review. You will receive an email once approved.',
                403
            ));
        }

        if (restaurant.status === 'rejected') {
            return next(new ErrorResponse(
                'Your restaurant application was not approved. Please contact support for more information.',
                403
            ));
        }

        if (restaurant.status === 'suspended') {
            return next(new ErrorResponse(
                'Your restaurant account has been suspended. Please contact support.',
                403
            ));
        }

        // Attach restaurant to request
        req.restaurant = restaurant;
        next();
    } catch (err) {
        return next(new ErrorResponse('Error verifying restaurant status', 500));
    }
};

// Check if rider is verified (for rider role)
exports.requireRiderVerification = async (req, res, next) => {
    if (req.user.role !== 'rider') {
        return next();
    }

    try {
        // Check user status first
        const user = await User.findById(req.user._id);
        
        const statusMessages = {
            'pending': 'Please complete your profile to access the dashboard.',
            'pending_verification': 'Your application is under review. You will be notified once approved.',
            'rejected': `Your application was rejected. Reason: ${user.statusReason || 'Not specified'}`,
            'suspended': `Your account is suspended. Reason: ${user.statusReason || 'Not specified'}`
        };

        if (user.status !== 'active') {
            return next(new ErrorResponse(
                statusMessages[user.status] || 'Account not active. Please contact support.',
                403
            ));
        }

        const RiderProfile = require('../models/RiderProfile');
        const riderProfile = await RiderProfile.findOne({ userId: req.user._id });

        if (!riderProfile) {
            return next(new ErrorResponse('Rider profile not found. Please complete registration.', 403));
        }

        // Attach rider profile to request
        req.riderProfile = riderProfile;
        next();
    } catch (err) {
        return next(new ErrorResponse('Error verifying rider status', 500));
    }
};
