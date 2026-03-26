const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');
const Menu = require('../models/Menu');
const Review = require('../models/Review');
const ErrorResponse = require('../utils/ErrorResponse');
const asyncHandler = require('../middleware/asyncHandler');

// @desc    Get restaurant dashboard stats
// @route   GET /api/restaurant/dashboard/stats
// @access  Private (Restaurant)
exports.getDashboardStats = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Today's orders
    const todayOrders = await Order.find({
        restaurantId,
        createdAt: { $gte: today, $lt: tomorrow }
    });

    // Calculate stats
    const todayRevenue = todayOrders.reduce((sum, order) => sum + (order.total || 0), 0);
    const todayOrderCount = todayOrders.length;
    const pendingOrders = await Order.countDocuments({
        restaurantId,
        status: { $in: ['placed', 'confirmed', 'preparing'] }
    });

    // Average preparation time (from orders that are ready/delivered)
    const completedOrders = await Order.find({
        restaurantId,
        status: { $in: ['ready', 'picked_up', 'delivered'] },
        'statusTimeline.confirmed': { $exists: true },
        'statusTimeline.ready': { $exists: true }
    }).limit(50);

    let avgPrepTime = 0;
    if (completedOrders.length > 0) {
        const prepTimes = completedOrders.map(order => {
            const confirmed = order.statusTimeline.find(s => s.status === 'confirmed')?.timestamp;
            const ready = order.statusTimeline.find(s => s.status === 'ready')?.timestamp;
            if (confirmed && ready) {
                return (ready - confirmed) / 60000; // minutes
            }
            return 0;
        }).filter(t => t > 0);
        
        if (prepTimes.length > 0) {
            avgPrepTime = Math.round(prepTimes.reduce((a, b) => a + b, 0) / prepTimes.length);
        }
    }

    // Cancellation rate
    const totalOrders = await Order.countDocuments({ restaurantId });
    const cancelledOrders = await Order.countDocuments({ 
        restaurantId, 
        status: 'cancelled' 
    });
    const cancellationRate = totalOrders > 0 
        ? Math.round((cancelledOrders / totalOrders) * 100) 
        : 0;

    // Rating
    const reviews = await Review.find({ restaurantId });
    const avgRating = reviews.length > 0
        ? (reviews.reduce((sum, r) => sum + r.ratings.overall, 0) / reviews.length).toFixed(1)
        : 0;

    res.status(200).json({
        success: true,
        data: {
            todayOrders: todayOrderCount,
            todayRevenue,
            pendingOrders,
            avgPrepTime,
            cancellationRate,
            avgRating,
            totalReviews: reviews.length
        }
    });
});

// @desc    Get sales chart data (last 7 days)
// @route   GET /api/restaurant/dashboard/sales-chart
// @access  Private (Restaurant)
exports.getSalesChartData = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    
    const days = [];
    const today = new Date();
    
    for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        date.setHours(0, 0, 0, 0);
        
        const nextDate = new Date(date);
        nextDate.setDate(nextDate.getDate() + 1);
        
        const orders = await Order.find({
            restaurantId,
            createdAt: { $gte: date, $lt: nextDate },
            status: { $ne: 'cancelled' }
        });
        
        const revenue = orders.reduce((sum, order) => sum + (order.total || 0), 0);
        
        days.push({
            date: date.toISOString().split('T')[0],
            day: date.toLocaleDateString('en-US', { weekday: 'short' }),
            orders: orders.length,
            revenue
        });
    }

    res.status(200).json({
        success: true,
        data: days
    });
});

// @desc    Get top selling items
// @route   GET /api/restaurant/dashboard/top-items
// @access  Private (Restaurant)
exports.getTopSellingItems = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const limit = parseInt(req.query.limit) || 5;

    const orders = await Order.find({
        restaurantId,
        status: { $ne: 'cancelled' }
    }).select('items');

    // Aggregate item sales
    const itemSales = {};
    orders.forEach(order => {
        order.items.forEach(item => {
            const key = item.name;
            if (!itemSales[key]) {
                itemSales[key] = { name: item.name, quantity: 0, revenue: 0 };
            }
            itemSales[key].quantity += item.quantity;
            itemSales[key].revenue += item.totalPrice;
        });
    });

    // Sort by quantity and get top items
    const topItems = Object.values(itemSales)
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, limit);

    res.status(200).json({
        success: true,
        data: topItems
    });
});

// @desc    Get orders by hour (peak times)
// @route   GET /api/restaurant/dashboard/orders-by-hour
// @access  Private (Restaurant)
exports.getOrdersByHour = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    
    const today = new Date();
    today.setDate(today.getDate() - 7); // Last 7 days

    const orders = await Order.find({
        restaurantId,
        createdAt: { $gte: today },
        status: { $ne: 'cancelled' }
    }).select('createdAt');

    // Group by hour
    const hourCounts = {};
    for (let i = 0; i < 24; i++) {
        hourCounts[i] = 0;
    }

    orders.forEach(order => {
        const hour = new Date(order.createdAt).getHours();
        hourCounts[hour]++;
    });

    const data = Object.entries(hourCounts).map(([hour, count]) => ({
        hour: parseInt(hour),
        label: `${hour.padStart(2, '0')}:00`,
        orders: count
    }));

    res.status(200).json({
        success: true,
        data
    });
});

// @desc    Get recent orders for dashboard
// @route   GET /api/restaurant/dashboard/recent-orders
// @access  Private (Restaurant)
exports.getRecentOrders = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const limit = parseInt(req.query.limit) || 10;

    const orders = await Order.find({ restaurantId })
        .populate('customerId', 'name phone')
        .sort('-createdAt')
        .limit(limit)
        .select('orderCode total status createdAt paymentMethod items');

    res.status(200).json({
        success: true,
        data: orders
    });
});

// @desc    Get live orders (for Kanban)
// @route   GET /api/restaurant/orders/live
// @access  Private (Restaurant)
exports.getLiveOrders = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;

    const orders = await Order.find({
        restaurantId,
        status: { $in: ['placed', 'confirmed', 'preparing', 'ready', 'picked_up'] }
    })
        .populate('customerId', 'name phone')
        .populate('riderId', 'name phone')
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
});

// @desc    Get order details
// @route   GET /api/restaurant/orders/:id
// @access  Private (Restaurant)
exports.getOrderDetails = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const restaurantId = req.restaurant._id;

    const order = await Order.findOne({ _id: id, restaurantId })
        .populate('customerId', 'name phone email')
        .populate('riderId', 'name phone');

    if (!order) {
        return next(new ErrorResponse('Order not found', 404));
    }

    res.status(200).json({
        success: true,
        data: order
    });
});

// @desc    Accept order
// @route   PUT /api/restaurant/orders/:id/accept
// @access  Private (Restaurant)
exports.acceptOrder = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const { estimatedPrepTime } = req.body;
    const restaurantId = req.restaurant._id;

    const order = await Order.findOne({ _id: id, restaurantId });

    if (!order) {
        return next(new ErrorResponse('Order not found', 404));
    }

    if (order.status !== 'placed') {
        return next(new ErrorResponse('Order cannot be accepted at this stage', 400));
    }

    // Update status
    order.status = 'confirmed';
    order.estimatedPrepTime = estimatedPrepTime || 30;
    order.statusTimeline.push({
        status: 'confirmed',
        timestamp: new Date(),
        note: `Estimated prep time: ${estimatedPrepTime || 30} minutes`
    });

    await order.save();

    // Emit socket event to customer
    const io = req.app.get('io');
    if (io) {
        io.to(`order_${order._id}`).emit('order_status_update', {
            status: order.status,
            estimatedPrepTime: order.estimatedPrepTime,
            timestamp: new Date()
        });
    }

    res.status(200).json({
        success: true,
        data: order,
        message: 'Order accepted'
    });
});

// @desc    Reject order
// @route   PUT /api/restaurant/orders/:id/reject
// @access  Private (Restaurant)
exports.rejectOrder = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const { reason } = req.body;
    const restaurantId = req.restaurant._id;

    if (!reason) {
        return next(new ErrorResponse('Rejection reason is required', 400));
    }

    const order = await Order.findOne({ _id: id, restaurantId });

    if (!order) {
        return next(new ErrorResponse('Order not found', 404));
    }

    if (order.status !== 'placed') {
        return next(new ErrorResponse('Order cannot be rejected at this stage', 400));
    }

    order.status = 'rejected';
    order.rejectionReason = reason;
    order.statusTimeline.push({
        status: 'rejected',
        timestamp: new Date(),
        note: reason
    });

    await order.save();

    // Emit socket event
    const io = req.app.get('io');
    if (io) {
        io.to(`order_${order._id}`).emit('order_status_update', {
            status: order.status,
            reason,
            timestamp: new Date()
        });
    }

    res.status(200).json({
        success: true,
        data: order,
        message: 'Order rejected'
    });
});

// @desc    Start preparing order
// @route   PUT /api/restaurant/orders/:id/preparing
// @access  Private (Restaurant)
exports.startPreparing = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const restaurantId = req.restaurant._id;

    const order = await Order.findOne({ _id: id, restaurantId });

    if (!order) {
        return next(new ErrorResponse('Order not found', 404));
    }

    if (!['confirmed'].includes(order.status)) {
        return next(new ErrorResponse('Order must be confirmed first', 400));
    }

    order.status = 'preparing';
    order.statusTimeline.push({
        status: 'preparing',
        timestamp: new Date(),
        note: 'Food preparation started'
    });

    await order.save();

    // Emit socket event
    const io = req.app.get('io');
    if (io) {
        io.to(`order_${order._id}`).emit('order_status_update', {
            status: order.status,
            timestamp: new Date()
        });
    }

    res.status(200).json({
        success: true,
        data: order,
        message: 'Preparation started'
    });
});

// @desc    Mark order ready
// @route   PUT /api/restaurant/orders/:id/ready
// @access  Private (Restaurant)
exports.markReady = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const restaurantId = req.restaurant._id;

    const order = await Order.findOne({ _id: id, restaurantId });

    if (!order) {
        return next(new ErrorResponse('Order not found', 404));
    }

    if (!['confirmed', 'preparing'].includes(order.status)) {
        return next(new ErrorResponse('Order must be in preparation', 400));
    }

    order.status = 'ready';
    order.statusTimeline.push({
        status: 'ready',
        timestamp: new Date(),
        note: 'Order is ready for pickup'
    });

    await order.save();

    // Emit socket event to notify rider assignment system
    const io = req.app.get('io');
    if (io) {
        io.to(`order_${order._id}`).emit('order_status_update', {
            status: order.status,
            timestamp: new Date()
        });
        
        // Notify admin/rider system that order is ready for pickup
        io.to('admin_orders').emit('order_ready_for_pickup', {
            orderId: order._id,
            restaurantId,
            restaurantName: req.restaurant.name
        });
    }

    res.status(200).json({
        success: true,
        data: order,
        message: 'Order marked as ready'
    });
});

// @desc    Get weekly comparison
// @route   GET /api/restaurant/dashboard/weekly-comparison
// @access  Private (Restaurant)
exports.getWeeklyComparison = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    
    const thisWeekStart = new Date();
    thisWeekStart.setDate(thisWeekStart.getDate() - 7);
    thisWeekStart.setHours(0, 0, 0, 0);

    const lastWeekStart = new Date(thisWeekStart);
    lastWeekStart.setDate(lastWeekStart.getDate() - 7);
    
    const lastWeekEnd = new Date(thisWeekStart);

    const [thisWeekOrders, lastWeekOrders] = await Promise.all([
        Order.find({
            restaurantId,
            createdAt: { $gte: thisWeekStart },
            status: { $ne: 'cancelled' }
        }),
        Order.find({
            restaurantId,
            createdAt: { $gte: lastWeekStart, $lt: lastWeekEnd },
            status: { $ne: 'cancelled' }
        })
    ]);

    const thisWeekRevenue = thisWeekOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    const lastWeekRevenue = lastWeekOrders.reduce((sum, o) => sum + (o.total || 0), 0);

    const revenueChange = lastWeekRevenue > 0 
        ? Math.round(((thisWeekRevenue - lastWeekRevenue) / lastWeekRevenue) * 100)
        : 100;

    const ordersChange = lastWeekOrders.length > 0
        ? Math.round(((thisWeekOrders.length - lastWeekOrders.length) / lastWeekOrders.length) * 100)
        : 100;

    res.status(200).json({
        success: true,
        data: {
            thisWeek: {
                orders: thisWeekOrders.length,
                revenue: thisWeekRevenue
            },
            lastWeek: {
                orders: lastWeekOrders.length,
                revenue: lastWeekRevenue
            },
            changes: {
                orders: ordersChange,
                revenue: revenueChange
            }
        }
    });
});

module.exports = exports;
