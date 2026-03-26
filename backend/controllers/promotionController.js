const Promotion = require('../models/Promotion');
const Order = require('../models/Order');
const ErrorResponse = require('../utils/ErrorResponse');
const redis = require('../config/redis');

// @desc    Get all promotions (Admin)
// @route   GET /api/promotions
// @access  Private (Admin)
exports.getPromotions = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const filter = {};
        if (req.query.isActive !== undefined) {
            filter.isActive = req.query.isActive === 'true';
        }
        if (req.query.type) {
            filter.type = req.query.type;
        }

        const promotions = await Promotion.find(filter)
            .populate('restaurants', 'name')
            .populate('createdBy', 'name')
            .sort('-createdAt')
            .skip(skip)
            .limit(limit);

        const total = await Promotion.countDocuments(filter);

        res.status(200).json({
            success: true,
            data: promotions,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Get active promotions (Public)
// @route   GET /api/promotions/active
// @access  Public
exports.getActivePromotions = async (req, res, next) => {
    try {
        // Check cache first
        const cached = await redis.get('promotions:active');
        if (cached) {
            return res.status(200).json({
                success: true,
                data: JSON.parse(cached)
            });
        }

        const now = new Date();
        const promotions = await Promotion.find({
            isActive: true,
            validFrom: { $lte: now },
            validUntil: { $gte: now }
        })
        .populate('restaurants', 'name logo')
        .select('-createdBy');

        // Cache for 5 minutes
        await redis.setex('promotions:active', 300, JSON.stringify(promotions));

        res.status(200).json({
            success: true,
            count: promotions.length,
            data: promotions
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Create promotion (Admin)
// @route   POST /api/promotions
// @access  Private (Admin)
exports.createPromotion = async (req, res, next) => {
    try {
        const promotion = await Promotion.create({
            ...req.body,
            createdBy: req.user.id
        });

        // Clear cache
        await redis.del('promotions:active');

        res.status(201).json({
            success: true,
            data: promotion
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Update promotion (Admin)
// @route   PUT /api/promotions/:id
// @access  Private (Admin)
exports.updatePromotion = async (req, res, next) => {
    try {
        const promotion = await Promotion.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );

        if (!promotion) {
            return next(new ErrorResponse('Promotion not found', 404));
        }

        // Clear cache
        await redis.del('promotions:active');

        res.status(200).json({
            success: true,
            data: promotion
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Delete promotion (Admin)
// @route   DELETE /api/promotions/:id
// @access  Private (Admin)
exports.deletePromotion = async (req, res, next) => {
    try {
        const promotion = await Promotion.findByIdAndDelete(req.params.id);

        if (!promotion) {
            return next(new ErrorResponse('Promotion not found', 404));
        }

        // Clear cache
        await redis.del('promotions:active');

        res.status(200).json({
            success: true,
            message: 'Promotion deleted successfully'
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Validate promotion code
// @route   POST /api/promotions/validate
// @access  Private
exports.validatePromotion = async (req, res, next) => {
    try {
        const { code, orderAmount, restaurantId } = req.body;
        const userId = req.user.id;

        const promotion = await Promotion.findOne({ code: code.toUpperCase() });

        if (!promotion) {
            return res.status(400).json({
                success: false,
                error: 'Invalid promotion code'
            });
        }

        // Check validity
        const validityCheck = promotion.isValid(userId, orderAmount, restaurantId);
        if (!validityCheck.valid) {
            return res.status(400).json({
                success: false,
                error: validityCheck.reason
            });
        }

        // Check per-user limit
        const userUsage = await Order.countDocuments({
            customer: userId,
            promoCode: code.toUpperCase()
        });

        if (userUsage >= promotion.perUserLimit) {
            return res.status(400).json({
                success: false,
                error: `You have already used this promotion ${promotion.perUserLimit} time(s)`
            });
        }

        // Calculate discount
        const { discount, freeDelivery } = promotion.calculateDiscount(orderAmount);

        res.status(200).json({
            success: true,
            data: {
                promotion,
                discount,
                freeDelivery,
                finalAmount: orderAmount - discount
            }
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Apply promotion to order (called internally during order creation)
// @route   POST /api/promotions/apply
// @access  Private
exports.applyPromotion = async (req, res, next) => {
    try {
        const { code, orderId } = req.body;

        const promotion = await Promotion.findOne({ code: code.toUpperCase() });
        if (!promotion) {
            return next(new ErrorResponse('Invalid promotion code', 400));
        }

        const order = await Order.findById(orderId);
        if (!order) {
            return next(new ErrorResponse('Order not found', 404));
        }

        // Increment usage count
        promotion.usedCount += 1;
        await promotion.save();

        // Clear cache
        await redis.del('promotions:active');

        res.status(200).json({
            success: true,
            message: 'Promotion applied successfully'
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Get promotion statistics (Admin)
// @route   GET /api/promotions/:id/stats
// @access  Private (Admin)
exports.getPromotionStats = async (req, res, next) => {
    try {
        const promotion = await Promotion.findById(req.params.id);
        if (!promotion) {
            return next(new ErrorResponse('Promotion not found', 404));
        }

        // Get orders using this promotion
        const orders = await Order.find({ promoCode: promotion.code })
            .select('totalAmount discount createdAt')
            .sort('-createdAt');

        const totalSavings = orders.reduce((acc, o) => acc + (o.discount || 0), 0);

        res.status(200).json({
            success: true,
            data: {
                promotion,
                usageCount: orders.length,
                totalSavings,
                recentOrders: orders.slice(0, 10)
            }
        });
    } catch (err) {
        next(err);
    }
};
