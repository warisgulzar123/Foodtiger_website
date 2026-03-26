const mongoose = require('mongoose');
const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');
const MenuCategory = require('../models/MenuCategory');
const Review = require('../models/Review');
const ErrorResponse = require('../utils/ErrorResponse');

// @desc    Get restaurant dashboard stats
// @route   GET /api/restaurant/dashboard
// @access  Private/Restaurant
exports.getDashboardStats = async (req, res, next) => {
    try {
        // 1. Find the restaurant belonging to this user
        const restaurant = await Restaurant.findOne({ owner: req.user.id });
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found for this user' });
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // 2. Get today's orders count and revenue
        const todayOrders = await Order.aggregate([
            {
                $match: {
                    restaurant: restaurant._id,
                    createdAt: { $gte: today },
                    status: { $ne: 'cancelled' }
                }
            },
            {
                $group: {
                    _id: null,
                    count: { $sum: 1 },
                    revenue: { $sum: '$subtotal' } // Restaurant revenue (excluding delivery fee, theoretically minus commission later)
                }
            }
        ]);

        // 3. Get pending orders count
        const pendingOrdersCount = await Order.countDocuments({
            restaurant: restaurant._id,
            status: 'pending'
        });

        // 4. Get active orders (preparing, ready_for_pickup) count
        const activeOrdersCount = await Order.countDocuments({
            restaurant: restaurant._id,
            status: { $in: ['accepted', 'preparing', 'ready_for_pickup'] }
        });

        const grossRevenue = todayOrders[0]?.revenue || 0;
        const commissionRate = restaurant.commission || 25;
        const netRevenue = grossRevenue * (1 - commissionRate / 100);

        res.status(200).json({
            success: true,
            data: {
                todayOrders: todayOrders[0]?.count || 0,
                revenue: grossRevenue, // Keeping key name same for frontend compatibility if needed
                grossRevenue,
                netRevenue,
                commissionRate,
                pendingOrders: pendingOrdersCount,
                activeOrders: activeOrdersCount,
                rating: restaurant.averageRating || 0,
                isOpen: restaurant.isOpen,
                status: restaurant.status,
                isApproved: restaurant.isApproved
            }
        });

    } catch (error) {
        next(error);
    }
};

// @desc    Get restaurant orders (paginated, filterable)
// @route   GET /api/restaurant/orders
// @access  Private/Restaurant
exports.getOrders = async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findOne({ owner: req.user.id });
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        const { status, date, page = 1, limit = 20 } = req.query;

        const query = { restaurant: restaurant._id };

        if (status && status !== 'all') {
            // Handle special grouped statuses for Kanban
            if (status === 'active') {
                query.status = { $in: ['pending', 'accepted', 'preparing', 'ready_for_pickup'] };
            } else {
                query.status = status;
            }
        }

        if (date) {
            const startDate = new Date(date);
            startDate.setHours(0, 0, 0, 0);
            const endDate = new Date(date);
            endDate.setHours(23, 59, 59, 999);
            query.createdAt = { $gte: startDate, $lte: endDate };
        }

        const startIndex = (parseInt(page) - 1) * parseInt(limit);
        const total = await Order.countDocuments(query);

        const orders = await Order.find(query)
            .populate('customer', 'name phone email')
            .populate('rider', 'name phone')
            .sort('-createdAt')
            .skip(startIndex)
            .limit(parseInt(limit));

        res.status(200).json({
            success: true,
            count: orders.length,
            total,
            page: parseInt(page),
            pages: Math.ceil(total / parseInt(limit)),
            data: orders
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get live orders for Kanban board
// @route   GET /api/restaurant/orders/live
// @access  Private/Restaurant
exports.getLiveOrders = async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findOne({ owner: req.user.id });
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        const orders = await Order.find({
            restaurant: restaurant._id,
            status: { $in: ['placed', 'confirmed', 'preparing', 'ready', 'picked_up'] }
        })
            .populate('customer', 'name phone')
            .populate('rider', 'name phone')
            .sort('createdAt');

        // Group by status for Kanban
        const grouped = {
            new: orders.filter(o => o.status === 'placed'),
            preparing: orders.filter(o => ['confirmed', 'preparing'].includes(o.status)),
            ready: orders.filter(o => o.status === 'ready'),
            completed: orders.filter(o => o.status === 'picked_up')
        };

        res.status(200).json({
            success: true,
            data: {
                orders,
                grouped
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Accept order
// @route   PUT /api/restaurant/order/:id/accept
// @access  Private/Restaurant
exports.acceptOrder = async (req, res, next) => {
    try {
        const { estimatedPrepTime } = req.body;
        const restaurant = await Restaurant.findOne({ owner: req.user.id });
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        const order = await Order.findOne({ _id: req.params.id, restaurant: restaurant._id });
        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        if (order.status !== 'placed') {
            return res.status(400).json({ success: false, error: 'Order cannot be accepted at this stage' });
        }

        order.status = 'confirmed';
        order.estimatedPrepTime = estimatedPrepTime || 30;
        order.statusHistory.push({
            status: 'confirmed',
            timestamp: new Date(),
            note: `Estimated prep time: ${estimatedPrepTime || 30} minutes`
        });

        await order.save();
        await order.populate('customer', 'name phone');

        // Emit socket event
        const io = req.app.get('io');
        if (io) {
            io.to(`order_${order._id}`).emit('order_status_update', {
                orderId: order._id,
                status: 'confirmed',
                estimatedPrepTime: order.estimatedPrepTime
            });
            io.to(`restaurant_${restaurant._id}`).emit('order_updated', { orderId: order._id });
        }

        res.status(200).json({ success: true, data: order, message: 'Order accepted' });
    } catch (error) {
        next(error);
    }
};

// @desc    Reject order
// @route   PUT /api/restaurant/order/:id/reject
// @access  Private/Restaurant
exports.rejectOrder = async (req, res, next) => {
    try {
        const { reason } = req.body;
        if (!reason) {
            return res.status(400).json({ success: false, error: 'Rejection reason is required' });
        }

        const restaurant = await Restaurant.findOne({ owner: req.user.id });
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        const order = await Order.findOne({ _id: req.params.id, restaurant: restaurant._id });
        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        if (order.status !== 'placed') {
            return res.status(400).json({ success: false, error: 'Order cannot be rejected at this stage' });
        }

        order.status = 'rejected';
        order.rejectionReason = reason;
        order.statusHistory.push({
            status: 'rejected',
            timestamp: new Date(),
            note: reason
        });

        await order.save();

        // Emit socket event
        const io = req.app.get('io');
        if (io) {
            io.to(`order_${order._id}`).emit('order_status_update', {
                orderId: order._id,
                status: 'rejected',
                reason
            });
            io.to(`restaurant_${restaurant._id}`).emit('order_updated', { orderId: order._id });
        }

        res.status(200).json({ success: true, data: order, message: 'Order rejected' });
    } catch (error) {
        next(error);
    }
};

// @desc    Start preparing order
// @route   PUT /api/restaurant/order/:id/preparing
// @access  Private/Restaurant
exports.startPreparing = async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findOne({ owner: req.user.id });
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        const order = await Order.findOne({ _id: req.params.id, restaurant: restaurant._id });
        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        if (!['confirmed'].includes(order.status)) {
            return res.status(400).json({ success: false, error: 'Order must be confirmed first' });
        }

        order.status = 'preparing';
        order.statusHistory.push({
            status: 'preparing',
            timestamp: new Date(),
            note: 'Food preparation started'
        });

        await order.save();

        // Emit socket event
        const io = req.app.get('io');
        if (io) {
            io.to(`order_${order._id}`).emit('order_status_update', {
                orderId: order._id,
                status: 'preparing'
            });
            io.to(`restaurant_${restaurant._id}`).emit('order_updated', { orderId: order._id });
        }

        res.status(200).json({ success: true, data: order, message: 'Preparation started' });
    } catch (error) {
        next(error);
    }
};

// @desc    Mark order ready for pickup
// @route   PUT /api/restaurant/order/:id/ready
// @access  Private/Restaurant
exports.markReady = async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findOne({ owner: req.user.id });
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        const order = await Order.findOne({ _id: req.params.id, restaurant: restaurant._id });
        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        if (!['confirmed', 'preparing'].includes(order.status)) {
            return res.status(400).json({ success: false, error: 'Order must be in preparation' });
        }

        order.status = 'ready';
        order.statusHistory.push({
            status: 'ready',
            timestamp: new Date(),
            note: 'Order is ready for pickup'
        });

        await order.save();

        // Emit socket event - notify rider assignment system
        const io = req.app.get('io');
        if (io) {
            io.to(`order_${order._id}`).emit('order_status_update', {
                orderId: order._id,
                status: 'ready'
            });
            io.to(`restaurant_${restaurant._id}`).emit('order_updated', { orderId: order._id });
            // Notify admin/rider system that order is ready for pickup
            io.to('admin_orders').emit('order_ready_for_pickup', {
                orderId: order._id,
                restaurantId: restaurant._id,
                restaurantName: restaurant.name
            });
        }

        res.status(200).json({ success: true, data: order, message: 'Order marked as ready' });
    } catch (error) {
        next(error);
    }
};

// @desc    Update order status
// @route   PUT /api/restaurant/orders/:id/status
// @access  Private/Restaurant
exports.updateOrderStatus = async (req, res, next) => {
    try {
        const { status, reason } = req.body;

        // Validate orderId
        if (!req.params.id) {
            return res.status(400).json({ success: false, error: 'Order ID is required' });
        }

        // Restaurant can set these statuses
        const validStatuses = ['confirmed', 'preparing', 'ready', 'cancelled', 'rejected'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ 
                success: false, 
                error: `Invalid status '${status}'. Restaurant can only set: ${validStatuses.join(', ')}` 
            });
        }

        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        const restaurant = await Restaurant.findOne({ owner: req.user.id });
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }
        
        if (order.restaurant.toString() !== restaurant._id.toString()) {
            return res.status(403).json({ success: false, error: 'Not authorized to update this order' });
        }

        // Validate status flow
        const currentStatus = order.status;
        const validFlows = {
            'placed': ['confirmed', 'rejected', 'cancelled'],
            'confirmed': ['preparing', 'cancelled'],
            'preparing': ['ready', 'cancelled'],
            'ready': [], // Restaurant cannot change status after ready - rider takes over
        };

        if (!validFlows[currentStatus]?.includes(status)) {
            return res.status(400).json({ 
                success: false, 
                error: `Cannot change status from '${currentStatus}' to '${status}'` 
            });
        }

        // Update order status
        order.status = status;
        order.statusHistory.push({
            status,
            timestamp: new Date(),
            note: status === 'cancelled' || status === 'rejected' 
                ? (reason || `Order ${status} by restaurant`) 
                : `Order status updated to ${status}`
        });

        if (status === 'rejected' || status === 'cancelled') {
            order.rejectionReason = reason;
        }

        await order.save();

        // Re-populate for response
        await order.populate('customer', 'name phone');

        // Socket emission to order room (customer tracking)
        const io = req.app.get('io');
        if (io) {
            io.to(`order_${order._id}`).emit('order_status_update', {
                orderId: order._id,
                status: status,
                note: order.statusHistory[order.statusHistory.length - 1].note
            });
            // Notify customer directly
            if (order.customer?._id) {
                io.to(`user_${order.customer._id}`).emit('order_notification', {
                    type: 'status_update',
                    orderId: order._id,
                    status,
                    message: `Your order has been ${status}`
                });
            }
            // Notify restaurant room to refresh kanban
            io.to(`restaurant_${restaurant._id}`).emit('order_updated', { 
                orderId: order._id,
                status 
            });
        }

        res.status(200).json({
            success: true,
            data: order,
            message: `Order status updated to ${status}`
        });
    } catch (error) {
        console.error('Update order status error:', error);
        next(error);
    }
};

// @desc    Get restaurant analytics (Sales, Top Items, Orders by Hour)
// @route   GET /api/restaurant/analytics
// @access  Private/Restaurant
exports.getAnalytics = async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findOne({ owner: req.user.id });
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        const { days = 7 } = req.query;
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days));
        startDate.setHours(0, 0, 0, 0);

        // 1. Daily Sales Trend
        const salesTrend = await Order.aggregate([
            {
                $match: {
                    restaurant: restaurant._id,
                    createdAt: { $gte: startDate },
                    status: 'delivered'
                }
            },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    revenue: { $sum: "$subtotal" },
                    orders: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        // 2. Top Items
        const topItems = await Order.aggregate([
            {
                $match: {
                    restaurant: restaurant._id,
                    createdAt: { $gte: startDate },
                    status: { $ne: 'cancelled' }
                }
            },
            { $unwind: "$items" },
            {
                $group: {
                    _id: "$items.name",
                    quantitySold: { $sum: "$items.quantity" },
                    revenue: { $sum: "$items.itemTotal" }
                }
            },
            { $sort: { quantitySold: -1 } },
            { $limit: 5 }
        ]);

        // 3. Orders by Hour (Today)
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const hourlyData = await Order.aggregate([
            {
                $match: {
                    restaurant: restaurant._id,
                    createdAt: { $gte: today },
                    status: { $ne: 'cancelled' }
                }
            },
            {
                $group: {
                    _id: { $hour: "$createdAt" },
                    count: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        // 4. Performance Metrics (Avg Prep Time)
        // Calculating difference between 'accepted' and 'ready_for_pickup' status changes
        const performance = await Order.aggregate([
            {
                $match: {
                    restaurant: restaurant._id,
                    status: 'delivered',
                    createdAt: { $gte: startDate }
                }
            },
            {
                $project: {
                    prepTime: {
                        $divide: [
                            {
                                $subtract: [
                                    {
                                        $last: {
                                            $filter: {
                                                input: "$statusHistory",
                                                as: "sh",
                                                cond: { $eq: ["$$sh.status", "ready_for_pickup"] }
                                            }
                                        }
                                    },
                                    {
                                        $first: {
                                            $filter: {
                                                input: "$statusHistory",
                                                as: "sh",
                                                cond: { $eq: ["$$sh.status", "accepted"] }
                                            }
                                        }
                                    }
                                ]
                            },
                            60000 // Convert to minutes
                        ]
                    }
                }
            },
            {
                $group: {
                    _id: null,
                    avgPrepTime: { $avg: "$prepTime" },
                    cancellationRate: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } } // Needs better cancel tracking
                }
            }
        ]);

        res.status(200).json({
            success: true,
            data: {
                salesTrend,
                topItems,
                hourlyData,
                avgPrepTime: performance[0]?.avgPrepTime || 0
            }
        });

    } catch (error) {
        next(error);
    }
};

// @desc    Toggle Restaurant online/offline status
// @route   PUT /api/restaurant/status
// @access  Private/Restaurant
exports.toggleRestaurantStatus = async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findOne({ owner: req.user.id });
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        // Accept explicit isOpen value, or toggle if not provided
        const { isOpen } = req.body;
        restaurant.isOpen = isOpen !== undefined ? isOpen : !restaurant.isOpen;
        
        await restaurant.save();

        console.log(`🔄 Restaurant ${restaurant.name} status: ${restaurant.isOpen ? 'OPEN' : 'CLOSED'}`);

        res.status(200).json({
            success: true,
            data: { isOpen: restaurant.isOpen },
            message: `Store is now ${restaurant.isOpen ? 'OPEN' : 'CLOSED'}`
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get restaurant profile
// @route   GET /api/restaurant/profile
// @access  Private/Restaurant
exports.getProfile = async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findOne({ owner: req.user.id });
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        res.status(200).json({
            success: true,
            data: restaurant
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get restaurant approval status
// @route   GET /api/restaurant/status
// @access  Private/Restaurant (accessible even when pending)
exports.getApprovalStatus = async (req, res, next) => {
    try {
        console.log('📋 Getting approval status for user:', req.user.id);
        
        const restaurant = await Restaurant.findOne({ owner: req.user.id });
        
        if (!restaurant) {
            console.log('❌ No restaurant found for user:', req.user.id);
            return res.status(404).json({ 
                success: false, 
                error: 'Restaurant profile not found. Please contact support.',
                needsProfile: true
            });
        }

        console.log(`✅ Restaurant found: ${restaurant.name}, Status: ${restaurant.status}`);

        res.status(200).json({
            success: true,
            data: {
                status: restaurant.status,
                isApproved: restaurant.isApproved,
                onboardingCompleted: restaurant.onboardingCompleted,
                rejectionReason: restaurant.rejectionReason,
                name: restaurant.name
            }
        });
    } catch (error) {
        console.error('❌ Error in getApprovalStatus:', error);
        next(error);
    }
};

// @desc    Update restaurant profile
// @route   PUT /api/restaurant/profile
// @access  Private/Restaurant
exports.updateProfile = async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findOne({ owner: req.user.id });
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        const {
            name,
            description,
            cuisine,
            phoneNumber,
            address,
            city,
            openingHours,
            bankDetails,
            minimumOrder,
            deliveryTime,
            deliveryFee
        } = req.body;

        const updateData = {
            name,
            description,
            cuisine,
            phoneNumber,
            address,
            city,
            openingHours,
            bankDetails,
            minimumOrder,
            deliveryTime,
            deliveryFee
        };

        // Remove undefined fields
        Object.keys(updateData).forEach(key => updateData[key] === undefined && delete updateData[key]);

        const updatedRestaurant = await Restaurant.findByIdAndUpdate(
            restaurant._id,
            updateData,
            { new: true, runValidators: true }
        );

        res.status(200).json({
            success: true,
            data: updatedRestaurant
        });
    } catch (error) {
        next(error);
    }
};
