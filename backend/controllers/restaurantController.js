const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const MenuCategory = require('../models/MenuCategory');
const Review = require('../models/Review');
const ErrorResponse = require('../utils/ErrorResponse');
const NodeCache = require('node-cache');
const cloudinary = require('cloudinary').v2;
const sendEmail = require('../utils/sendEmail');

// Standard TTL 5 minutes for restaurant data
const cache = new NodeCache({ stdTTL: 300 });

// @desc    Get nearby restaurants based on user location
// @route   GET /api/restaurants/nearby
// @access  Public
exports.getNearbyRestaurants = async (req, res, next) => {
    try {
        const { lat, lng, radius = 5 } = req.query; // radius in km
        console.log('NEARBY_FETCH:', { lat, lng, radius });

        if (!lat || !lng) {
            return res.status(400).json({ success: false, error: 'Latitude and longitude required' });
        }

        const restaurants = await Restaurant.find({
            location: {
                $geoWithin: {
                    $centerSphere: [[parseFloat(lng), parseFloat(lat)], radius / 6378.1] // Convert km to radians
                }
            },
            status: 'approved'
        }).populate('owner', 'name email phone');

        res.status(200).json({
            success: true,
            count: restaurants.length,
            data: restaurants
        });
    } catch (error) {
        process.env.NODE_ENV !== 'production' && console.error('NEARBY_FETCH_ERROR:', error);
        next(error);
    }
};

// @desc    Get all restaurants with filtering, sorting, pagination
// @route   GET /api/restaurants
// @access  Public
exports.getRestaurants = async (req, res, next) => {
    try {
        const {
            page = 1,
            limit = 20,
            cuisine,
            minRating,
            sort = 'rating',
            lat,
            lng,
            search
        } = req.query;

        console.log('RESTAURANTS_FETCH_QUERY:', req.query);

        // Build query - only show approved restaurants
        const query = { status: 'approved' };

        if (cuisine) {
            query.cuisine = { $in: cuisine.split(',') };
        }

        if (minRating) {
            query.averageRating = { $gte: parseFloat(minRating) };
        }

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { cuisine: { $regex: search, $options: 'i' } }
            ];
        }

        // Build sort - default to rating if distance sort not possible
        let sortOption = {};
        const hasCoords = lat && lng;
        
        if (sort === 'distance' && hasCoords) {
            sortOption = { distance: 1 };
        } else if (sort === 'rating') {
            sortOption = { averageRating: -1 };
        } else if (sort === 'deliveryTime') {
            sortOption = { deliveryTime: 1 };
        } else if (sort === 'minOrder') {
            sortOption = { minimumOrder: 1 };
        } else {
            sortOption = { averageRating: -1 };
        }

        // Pagination
        const startIndex = (parseInt(page) - 1) * parseInt(limit);
        const total = await Restaurant.countDocuments(query);

        let restaurants;

        // If sorting by distance and location provided, use aggregation
        if (sort === 'distance' && hasCoords) {
            try {
                restaurants = await Restaurant.aggregate([
                    {
                        $geoNear: {
                            near: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
                            distanceField: 'distance',
                            spherical: true,
                            distanceMultiplier: 0.001, // Convert to km
                            query: query
                        }
                    },
                    { $sort: { distance: 1 } },
                    { $skip: startIndex },
                    { $limit: parseInt(limit) }
                ]);
                // Populate owner after aggregation
                await Restaurant.populate(restaurants, { path: 'owner', select: 'name email phone' });
            } catch (aggError) {
                console.error('AGGREGATION_ERROR, falling back:', aggError.message);
                // Fallback to regular find if aggregation fails
                restaurants = await Restaurant.find(query)
                    .populate('owner', 'name email phone')
                    .sort({ averageRating: -1 })
                    .limit(parseInt(limit))
                    .skip(startIndex);
            }
        } else {
            console.log('STANDARD_FIND: Using sort', sortOption);
            restaurants = await Restaurant.find(query)
                .populate('owner', 'name email phone')
                .sort(sortOption)
                .limit(parseInt(limit))
                .skip(startIndex);
        }

        const response = {
            success: true,
            count: restaurants.length,
            total,
            page: parseInt(page),
            pages: Math.ceil(total / parseInt(limit)),
            data: restaurants
        };

        res.status(200).json(response);
    } catch (error) {
        console.error('GET_RESTAURANTS_ERROR:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to fetch restaurants',
            details: process.env.NODE_ENV !== 'production' ? error.message : undefined
        });
    }
};

// @desc    Get single restaurant by ID
// @route   GET /api/restaurants/:id
// @access  Public
exports.getRestaurantById = async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findById(req.params.id)
            .populate('owner', 'name email phone');

        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        const response = {
            success: true,
            data: restaurant
        };

        // Standard get queries caches short to allow fresh single info
        cache.set(`restaurant_${req.params.id}`, response, 120);
        res.status(200).json(response);
    } catch (error) {
        next(error);
    }
};

// @desc    Get restaurant menu
// @route   GET /api/restaurants/:id/menu
// @access  Public
exports.getRestaurantMenu = async (req, res, next) => {
    try {
        const menu = await MenuCategory.find({ restaurant: req.params.id })
            .sort('order');

        if (!menu) {
            return res.status(404).json({ success: false, error: 'Menu not found' });
        }

        const response = {
            success: true,
            data: menu
        };

        cache.set(`menu_${req.params.id}`, response, 300);
        res.status(200).json(response);
    } catch (error) {
        next(error);
    }
};

// @desc    Get restaurant reviews
// @route   GET /api/restaurants/:id/reviews
// @access  Public
exports.getRestaurantReviews = async (req, res, next) => {
    try {
        const reviews = await Review.find({ restaurant: req.params.id })
            .populate('user', 'name avatar')
            .sort('-createdAt');

        res.status(200).json({
            success: true,
            count: reviews.length,
            data: reviews
        });
    } catch (error) {
        next(error);
    }
};
// @desc    Step 1: Basic Restaurant Registration
// @route   POST /api/restaurants/register/step1
// @access  Private (Restaurant)
exports.registerStep1 = async (req, res, next) => {
    try {
        const { name, businessEmail, phoneNumber, address, city, cuisine, taxId, coordinates } = req.body;

        // Check if restaurant already exists for this user (owner)
        let restaurant = await Restaurant.findOne({ owner: req.user.id });

        if (restaurant) {
            // Update existing restaurant (created during auth registration)
            restaurant.name = name || restaurant.name;
            restaurant.businessEmail = businessEmail || restaurant.businessEmail;
            restaurant.phoneNumber = phoneNumber || restaurant.phoneNumber;
            restaurant.address = address || restaurant.address;
            restaurant.city = city || restaurant.city;
            restaurant.cuisine = cuisine || restaurant.cuisine;
            restaurant.taxId = taxId || restaurant.taxId;
            if (coordinates) {
                restaurant.location = {
                    type: 'Point',
                    coordinates: coordinates
                };
            }
            await restaurant.save();
            
            console.log('✅ RESTAURANT_UPDATED:', restaurant._id);
        } else {
            // Create new restaurant (fallback if not created during auth)
            restaurant = await Restaurant.create({
                owner: req.user.id,
                name,
                businessEmail,
                phoneNumber,
                address,
                city,
                cuisine,
                taxId,
                location: {
                    type: 'Point',
                    coordinates: coordinates || [0, 0]
                },
                status: 'draft',
                onboardingCompleted: false
            });
            
            console.log('✅ RESTAURANT_CREATED:', restaurant._id);
        }

        res.status(200).json({
            success: true,
            data: restaurant
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Step 2: Upload Restaurant Documents
// @route   PUT /api/restaurants/:id/documents
// @access  Private (Restaurant Owner)
exports.uploadDocuments = async (req, res, next) => {
    try {
        let restaurant = await Restaurant.findById(req.params.id);

        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        // Check ownership
        if (restaurant.owner.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(401).json({ success: false, error: 'Not authorized' });
        }

        // Handle file uploads (assumes multer is used)
        if (req.files) {
            const docs = {};
            if (req.files.registrationCertificate) docs.registrationCertificate = req.files.registrationCertificate[0].path;
            if (req.files.ownerIdFront) docs.ownerIdFront = req.files.ownerIdFront[0].path;
            if (req.files.ownerIdBack) docs.ownerIdBack = req.files.ownerIdBack[0].path;
            if (req.files.menuFile) docs.menuFile = req.files.menuFile[0].path;

            restaurant.documents = { ...restaurant.documents, ...docs };
            await restaurant.save();
        }

        res.status(200).json({
            success: true,
            data: restaurant
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Step 3: Select Commercial Package & Submit
// @route   PUT /api/restaurants/:id/onboarding/complete
// @access  Private (Restaurant Owner)
exports.completeOnboarding = async (req, res, next) => {
    try {
        const { commissionTier, bankDetails } = req.body;

        let restaurant = await Restaurant.findById(req.params.id);

        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        // Check ownership
        if (restaurant.owner.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(401).json({ success: false, error: 'Not authorized' });
        }

        restaurant.commissionTier = commissionTier;
        restaurant.bankDetails = bankDetails;
        restaurant.status = 'pending'; // Now ready for admin review
        restaurant.onboardingCompleted = true; // Mark onboarding as complete

        // Set commission based on tier
        if (commissionTier === 'basic') restaurant.commission = 25;
        if (commissionTier === 'standard') restaurant.commission = 22;
        if (commissionTier === 'premium') restaurant.commission = 18;

        await restaurant.save();

        res.status(200).json({
            success: true,
            message: 'Application submitted for approval',
            data: restaurant
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get pending restaurants for approval
// @route   GET /api/restaurants/admin/pending
// @access  Private (Admin)
exports.getPendingRestaurants = async (req, res, next) => {
    try {
        const restaurants = await Restaurant.find({ status: 'pending' }).populate('owner', 'name email');

        res.status(200).json({
            success: true,
            count: restaurants.length,
            data: restaurants
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Approve or Reject Restaurant
// @route   PUT /api/restaurants/:id/approve
// @access  Private (Admin)
exports.updateApprovalStatus = async (req, res, next) => {
    try {
        const { status, reason, commissionOverride } = req.body;

        let restaurant = await Restaurant.findById(req.params.id);

        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        restaurant.status = status;
        if (commissionOverride) restaurant.commission = commissionOverride;

        // If approved, set flags
        if (status === 'approved') {
            restaurant.isApproved = true;
            restaurant.isOpen = true; // Initially open upon approval
        }

        await restaurant.save();

        // Send email notification to owner
        const owner = await User.findById(restaurant.owner);
        if (owner) {
            const subject = status === 'approved'
                ? 'Welcome to FoodTiger! Your Restaurant is Approved'
                : 'Update on Your FoodTiger Application';

            const html = status === 'approved'
                ? `
                    <div style="font-family: sans-serif; color: #333;">
                        <h2 style="color: #D70F64;">Welcome, Partner!</h2>
                        <p>Great news! Your restaurant <strong>${restaurant.name}</strong> has been approved by our team.</p>
                        <p>You can now log in to the FoodTiger Vendor Portal to:</p>
                        <ul>
                            <li>Set up your menu</li>
                            <li>Configure opening hours</li>
                            <li>Wait for your first order!</li>
                        </ul>
                        <p>We're excited to have you on board!</p>
                        <br/>
                        <p>Best Regards,<br/><strong>FoodTiger Onboarding Team</strong></p>
                    </div>
                `
                : `
                    <div style="font-family: sans-serif; color: #333;">
                        <h2 style="color: #D70F64;">Application Update</h2>
                        <p>Thank you for your interest in partnering with FoodTiger.</p>
                        <p>After reviewing your application for <strong>${restaurant.name}</strong>, we regret to inform you that we cannot proceed at this time.</p>
                        ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ''}
                        <p>If you have any questions, feel free to reply to this email.</p>
                        <br/>
                        <p>Best Regards,<br/><strong>FoodTiger Onboarding Team</strong></p>
                    </div>
                `;

            try {
                await sendEmail({
                    email: owner.email,
                    subject,
                    html
                });
            } catch (err) {
                console.error('Email sending failed:', err);
            }
        }

        res.status(200).json({
            success: true,
            message: `Restaurant ${status} successfully and owner notified`,
            data: restaurant
        });
    } catch (error) {
        next(error);
    }
};
