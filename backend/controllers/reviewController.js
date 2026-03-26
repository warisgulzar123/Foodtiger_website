const mongoose = require('mongoose');
const Review = require('../models/Review');
const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');
const ErrorResponse = require('../utils/ErrorResponse');

// @desc    Get reviews for a restaurant
// @route   GET /api/reviews/restaurant/:restaurantId
// @access  Public
exports.getRestaurantReviews = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const reviews = await Review.find({ restaurant: req.params.restaurantId })
            .populate('user', 'name avatar')
            .sort('-createdAt')
            .skip(skip)
            .limit(limit);

        const total = await Review.countDocuments({ restaurant: req.params.restaurantId });

        // Calculate rating distribution
        const ratingDistribution = await Review.aggregate([
            { $match: { restaurant: mongoose.Types.ObjectId(req.params.restaurantId) } },
            { $group: { _id: '$rating', count: { $sum: 1 } } },
            { $sort: { _id: -1 } }
        ]);

        res.status(200).json({
            success: true,
            data: reviews,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            },
            ratingDistribution
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Create a review
// @route   POST /api/reviews
// @access  Private (Customer)
exports.createReview = async (req, res, next) => {
    try {
        const { restaurantId, orderId, rating, comment, photos } = req.body;

        // Check if order exists and belongs to user
        const order = await Order.findById(orderId);
        if (!order) {
            return next(new ErrorResponse('Order not found', 404));
        }

        if (order.customer.toString() !== req.user.id) {
            return next(new ErrorResponse('Not authorized to review this order', 403));
        }

        // Check if order is delivered
        if (order.status !== 'delivered') {
            return next(new ErrorResponse('Can only review delivered orders', 400));
        }

        // Check if already reviewed
        const existingReview = await Review.findOne({ order: orderId, user: req.user.id });
        if (existingReview) {
            return next(new ErrorResponse('Already reviewed this order', 400));
        }

        const review = await Review.create({
            restaurant: restaurantId,
            user: req.user.id,
            order: orderId,
            rating,
            comment,
            photos: photos || []
        });

        // Mark order as reviewed
        order.isReviewed = true;
        await order.save();

        await review.populate('user', 'name avatar');

        res.status(201).json({
            success: true,
            data: review
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Respond to a review (Restaurant)
// @route   POST /api/reviews/:id/respond
// @access  Private (Restaurant)
exports.respondToReview = async (req, res, next) => {
    try {
        const { comment } = req.body;
        const review = await Review.findById(req.params.id).populate('restaurant');

        if (!review) {
            return next(new ErrorResponse('Review not found', 404));
        }

        // Check if user owns the restaurant
        if (review.restaurant.owner.toString() !== req.user.id && req.user.role !== 'admin') {
            return next(new ErrorResponse('Not authorized to respond to this review', 403));
        }

        review.restaurantReply = {
            comment,
            createdAt: new Date()
        };

        await review.save();

        res.status(200).json({
            success: true,
            data: review
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Get user's reviews
// @route   GET /api/reviews/my-reviews
// @access  Private
exports.getMyReviews = async (req, res, next) => {
    try {
        const reviews = await Review.find({ user: req.user.id })
            .populate('restaurant', 'name logo')
            .sort('-createdAt');

        res.status(200).json({
            success: true,
            count: reviews.length,
            data: reviews
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Delete a review
// @route   DELETE /api/reviews/:id
// @access  Private (Customer who created it)
exports.deleteReview = async (req, res, next) => {
    try {
        const review = await Review.findById(req.params.id);

        if (!review) {
            return next(new ErrorResponse('Review not found', 404));
        }

        if (review.user.toString() !== req.user.id && req.user.role !== 'admin') {
            return next(new ErrorResponse('Not authorized to delete this review', 403));
        }

        await review.deleteOne();

        res.status(200).json({
            success: true,
            message: 'Review deleted successfully'
        });
    } catch (err) {
        next(err);
    }
};
