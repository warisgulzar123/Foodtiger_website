const User = require('../models/User');
const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');
const RiderProfile = require('../models/RiderProfile');
const asyncHandler = require('../middleware/asyncHandler');

// @desc    Get top-level system KPI stats
// @route   GET /api/admin/dashboard/stats
// @access  Private/Admin
exports.getStats = asyncHandler(async (req, res, next) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);

    // User counts
    const [
        totalCustomers,
        totalRestaurants,
        totalRiders,
        pendingRestaurants,
        pendingRiders,
        approvedRiders,
        activeRestaurants,
        activeRiders
    ] = await Promise.all([
        User.countDocuments({ role: 'customer' }),
        User.countDocuments({ role: 'restaurant' }),
        User.countDocuments({ role: 'rider' }),
        Restaurant.countDocuments({ status: 'pending' }),
        RiderProfile.countDocuments({ applicationStatus: 'submitted' }),
        RiderProfile.countDocuments({ applicationStatus: 'approved' }),
        Restaurant.countDocuments({ status: 'approved', isOpen: true }),
        RiderProfile.countDocuments({ 'status.isOnline': true, 'documents.isVerified': true })
    ]);

    // Order stats
    const [
        totalOrders,
        todayOrders,
        monthOrders,
        lastMonthOrders,
        pendingOrders,
        activeOrders
    ] = await Promise.all([
        Order.countDocuments(),
        Order.countDocuments({ createdAt: { $gte: today } }),
        Order.countDocuments({ createdAt: { $gte: thisMonth } }),
        Order.countDocuments({ createdAt: { $gte: lastMonth, $lt: lastMonthEnd } }),
        Order.countDocuments({ status: 'placed' }),
        Order.countDocuments({ status: { $in: ['confirmed', 'preparing', 'ready_for_pickup', 'picked_up'] } })
    ]);

    // Revenue
    const revenueAgg = await Order.aggregate([
        { $match: { status: 'delivered' } },
        { $group: { _id: null, totalRevenue: { $sum: '$totalAmount' } } }
    ]);
    const totalRevenue = revenueAgg[0]?.totalRevenue || 0;

    const monthRevenueAgg = await Order.aggregate([
        { $match: { status: 'delivered', deliveredAt: { $gte: thisMonth } } },
        { $group: { _id: null, revenue: { $sum: '$totalAmount' } } }
    ]);
    const monthRevenue = monthRevenueAgg[0]?.revenue || 0;

    const lastMonthRevenueAgg = await Order.aggregate([
        { $match: { status: 'delivered', deliveredAt: { $gte: lastMonth, $lt: lastMonthEnd } } },
        { $group: { _id: null, revenue: { $sum: '$totalAmount' } } }
    ]);
    const lastMonthRevenue = lastMonthRevenueAgg[0]?.revenue || 0;

    // Commission earnings
    const commissionEarningsAgg = await Order.aggregate([
        { $match: { status: 'delivered' } },
        {
            $lookup: {
                from: 'restaurants',
                localField: 'restaurantId',
                foreignField: '_id',
                as: 'restaurant'
            }
        },
        { $unwind: '$restaurant' },
        {
            $project: {
                subtotal: 1,
                commission: '$restaurant.commission'
            }
        },
        {
            $group: {
                _id: null,
                totalCommission: {
                    $sum: { $multiply: ['$subtotal', { $divide: ['$commission', 100] }] }
                }
            }
        }
    ]);
    const totalCommission = Math.round(commissionEarningsAgg[0]?.totalCommission || 0);

    // Growth calculations
    const orderGrowth = lastMonthOrders > 0 
        ? Math.round(((monthOrders - lastMonthOrders) / lastMonthOrders) * 100) 
        : 100;
    const revenueGrowth = lastMonthRevenue > 0 
        ? Math.round(((monthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100) 
        : 100;

    res.status(200).json({
        success: true,
        data: {
            users: {
                total: totalCustomers + totalRestaurants + totalRiders,
                customers: totalCustomers,
                restaurants: totalRestaurants,
                riders: totalRiders
            },
            restaurants: {
                total: totalRestaurants,
                pending: pendingRestaurants,
                active: activeRestaurants
            },
            riders: {
                total: totalRiders,
                pending: pendingRiders,
                approved: approvedRiders,
                active: activeRiders
            },
            orders: {
                total: totalOrders,
                today: todayOrders,
                thisMonth: monthOrders,
                pending: pendingOrders,
                active: activeOrders,
                growth: orderGrowth
            },
            revenue: {
                total: Math.round(totalRevenue),
                thisMonth: Math.round(monthRevenue),
                growth: revenueGrowth
            },
            commission: {
                total: totalCommission
            }
        }
    });
});

// @desc    Get chart data for dashboard trends
// @route   GET /api/admin/dashboard/charts
// @access  Private/Admin
exports.getChartData = asyncHandler(async (req, res, next) => {
    const { period = 'week' } = req.query;

    let startDate = new Date();
    let groupFormat;

    switch (period) {
        case 'week':
            startDate.setDate(startDate.getDate() - 7);
            groupFormat = '%Y-%m-%d';
            break;
        case 'month':
            startDate.setMonth(startDate.getMonth() - 1);
            groupFormat = '%Y-%m-%d';
            break;
        case 'year':
            startDate.setFullYear(startDate.getFullYear() - 1);
            groupFormat = '%Y-%m';
            break;
        default:
            startDate.setDate(startDate.getDate() - 7);
            groupFormat = '%Y-%m-%d';
    }

    const ordersChart = await Order.aggregate([
        { $match: { createdAt: { $gte: startDate } } },
        {
            $group: {
                _id: { $dateToString: { format: groupFormat, date: '$createdAt' } },
                orders: { $sum: 1 },
                revenue: { $sum: '$totalAmount' }
            }
        },
        { $sort: { _id: 1 } }
    ]);

    const userSignups = await User.aggregate([
        { $match: { createdAt: { $gte: startDate } } },
        {
            $group: {
                _id: { 
                    date: { $dateToString: { format: groupFormat, date: '$createdAt' } },
                    role: '$role'
                },
                count: { $sum: 1 }
            }
        },
        { $sort: { '_id.date': 1 } }
    ]);

    // Process user signups by role
    const signupsByDate = {};
    userSignups.forEach(s => {
        const date = s._id.date;
        if (!signupsByDate[date]) {
            signupsByDate[date] = { date, customers: 0, restaurants: 0, riders: 0 };
        }
        signupsByDate[date][s._id.role + 's'] = s.count;
    });

    res.status(200).json({
        success: true,
        data: {
            orders: ordersChart.map(o => ({
                date: o._id,
                orders: o.orders,
                revenue: Math.round(o.revenue)
            })),
            signups: Object.values(signupsByDate)
        }
    });
});

// @desc    Get recent activity
// @route   GET /api/admin/dashboard/activity
// @access  Private/Admin
exports.getRecentActivity = asyncHandler(async (req, res, next) => {
    try {
        const limit = parseInt(req.query.limit) || 20;

        const [recentOrders, recentRestaurants, recentRiders] = await Promise.all([
            Order.find()
                .populate('restaurantId', 'name')
                .populate('customerId', 'name')
                .sort('-createdAt')
                .limit(limit)
                .select('orderCode status totalAmount createdAt restaurantId customerId')
                .lean()
                .catch(() => []),
            Restaurant.find({ status: 'pending' })
                .sort('-createdAt')
                .limit(5)
                .select('name status createdAt')
                .lean()
                .catch(() => []),
            RiderProfile.find({ applicationStatus: 'submitted' })
                .populate('userId', 'name')
                .sort('-createdAt')
                .limit(5)
                .select('personalInfo.fullName applicationStatus createdAt userId')
                .lean()
                .catch(() => [])
        ]);

        // Combine and sort activities with null safety
        const activities = [
            ...(recentOrders || []).filter(o => o).map(o => ({
                type: 'order',
                id: o._id,
                title: `New order #${o.orderCode || 'Unknown'}`,
                subtitle: `${o.restaurantId?.name || 'Unknown Restaurant'} - Rs.${o.totalAmount || 0}`,
                status: o.status,
                timestamp: o.createdAt
            })),
            ...(recentRestaurants || []).filter(r => r).map(r => ({
                type: 'restaurant',
                id: r._id,
                title: `New restaurant application`,
                subtitle: r.name || 'Unknown',
                status: r.status,
                timestamp: r.createdAt
            })),
            ...(recentRiders || []).filter(r => r).map(r => ({
                type: 'rider',
                id: r._id,
                title: `New rider application`,
                subtitle: r.personalInfo?.fullName || r.userId?.name || 'Unknown',
                status: r.applicationStatus,
                timestamp: r.createdAt
            }))
        ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, limit);

        res.status(200).json({
            success: true,
            data: activities
        });
    } catch (error) {
        console.error('Activity API Error:', error);
        // Return empty array instead of crashing
        res.status(200).json({
            success: true,
            data: []
        });
    }
});

// @desc    Get top restaurants
// @route   GET /api/admin/dashboard/top-restaurants
// @access  Private/Admin
exports.getTopRestaurants = asyncHandler(async (req, res, next) => {
    const limit = parseInt(req.query.limit) || 10;

    const topRestaurants = await Order.aggregate([
        { $match: { status: 'delivered' } },
        {
            $group: {
                _id: '$restaurantId',
                orders: { $sum: 1 },
                revenue: { $sum: '$totalAmount' }
            }
        },
        { $sort: { revenue: -1 } },
        { $limit: limit },
        {
            $lookup: {
                from: 'restaurants',
                localField: '_id',
                foreignField: '_id',
                as: 'restaurant'
            }
        },
        { $unwind: '$restaurant' },
        {
            $project: {
                _id: 1,
                orders: 1,
                revenue: 1,
                name: '$restaurant.name',
                logo: '$restaurant.logo',
                cuisine: '$restaurant.cuisine',
                averageRating: '$restaurant.averageRating'
            }
        }
    ]);

    res.status(200).json({
        success: true,
        data: topRestaurants
    });
});

// @desc    Get top riders
// @route   GET /api/admin/dashboard/top-riders
// @access  Private/Admin
exports.getTopRiders = asyncHandler(async (req, res, next) => {
    const limit = parseInt(req.query.limit) || 10;

    const topRiders = await Order.aggregate([
        { $match: { status: 'delivered', riderId: { $exists: true } } },
        {
            $group: {
                _id: '$riderId',
                deliveries: { $sum: 1 },
                earnings: { $sum: { $multiply: ['$deliveryFee', 0.8] } }
            }
        },
        { $sort: { deliveries: -1 } },
        { $limit: limit },
        {
            $lookup: {
                from: 'users',
                localField: '_id',
                foreignField: '_id',
                as: 'user'
            }
        },
        { $unwind: '$user' },
        {
            $project: {
                _id: 1,
                deliveries: 1,
                earnings: 1,
                name: '$user.name',
                phone: '$user.phone',
                avatar: '$user.avatar'
            }
        }
    ]);

    res.status(200).json({
        success: true,
        data: topRiders
    });
});

// @desc    Get order status distribution
// @route   GET /api/admin/dashboard/order-distribution
// @access  Private/Admin
exports.getOrderDistribution = asyncHandler(async (req, res, next) => {
    const distribution = await Order.aggregate([
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 }
            }
        },
        { $sort: { count: -1 } }
    ]);

    res.status(200).json({
        success: true,
        data: distribution.map(d => ({
            status: d._id,
            count: d.count
        }))
    });
});

// @desc    Get geographic distribution (Karachi areas)
// @route   GET /api/admin/dashboard/geo-distribution
// @access  Private/Admin
exports.getGeoDistribution = asyncHandler(async (req, res, next) => {
    const restaurantAreas = await Restaurant.aggregate([
        {
            $group: {
                _id: '$city',
                count: { $sum: 1 }
            }
        },
        { $sort: { count: -1 } },
        { $limit: 10 }
    ]);

    const orderAreas = await Order.aggregate([
        {
            $group: {
                _id: '$deliveryAddress.city',
                orders: { $sum: 1 },
                revenue: { $sum: '$totalAmount' }
            }
        },
        { $sort: { orders: -1 } },
        { $limit: 10 }
    ]);

    res.status(200).json({
        success: true,
        data: {
            restaurants: restaurantAreas,
            orders: orderAreas
        }
    });
});

// @desc    Get cuisine distribution
// @route   GET /api/admin/dashboard/cuisine-distribution
// @access  Private/Admin
exports.getCuisineDistribution = asyncHandler(async (req, res, next) => {
    const cuisineDist = await Restaurant.aggregate([
        { $unwind: '$cuisine' },
        {
            $group: {
                _id: '$cuisine',
                count: { $sum: 1 }
            }
        },
        { $sort: { count: -1 } },
        { $limit: 15 }
    ]);

    res.status(200).json({
        success: true,
        data: cuisineDist.map(c => ({
            cuisine: c._id,
            count: c.count
        }))
    });
});

// @desc    Get payment method distribution
// @route   GET /api/admin/dashboard/payment-distribution
// @access  Private/Admin
exports.getPaymentDistribution = asyncHandler(async (req, res, next) => {
    const paymentDist = await Order.aggregate([
        {
            $group: {
                _id: '$paymentMethod',
                count: { $sum: 1 },
                total: { $sum: '$totalAmount' }
            }
        },
        { $sort: { count: -1 } }
    ]);

    res.status(200).json({
        success: true,
        data: paymentDist.map(p => ({
            method: p._id || 'unknown',
            count: p.count,
            total: Math.round(p.total)
        }))
    });
});

// @desc    Get system health metrics
// @route   GET /api/admin/dashboard/health
// @access  Private/Admin
exports.getSystemHealth = asyncHandler(async (req, res, next) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const lastHour = new Date(Date.now() - 60 * 60 * 1000);

    // Orders in last hour
    const ordersLastHour = await Order.countDocuments({ createdAt: { $gte: lastHour } });

    // Average delivery time today
    const deliveredToday = await Order.find({
        status: 'delivered',
        deliveredAt: { $gte: today },
        createdAt: { $exists: true }
    });

    const avgDeliveryTime = deliveredToday.length > 0
        ? deliveredToday.reduce((sum, o) => {
            const created = new Date(o.createdAt);
            const delivered = new Date(o.deliveredAt);
            return sum + (delivered - created) / 60000; // minutes
        }, 0) / deliveredToday.length
        : 0;

    // Order cancellation rate today
    const [placed, cancelled] = await Promise.all([
        Order.countDocuments({ createdAt: { $gte: today } }),
        Order.countDocuments({ status: 'cancelled', createdAt: { $gte: today } })
    ]);

    const cancellationRate = placed > 0 ? Math.round((cancelled / placed) * 100) : 0;

    // Rider acceptance rate (last 100 orders)
    const recentOrders = await Order.find({ riderId: { $exists: true } })
        .sort('-createdAt')
        .limit(100);
    const riderAcceptanceRate = recentOrders.length > 0 
        ? Math.round((recentOrders.length / 100) * 100)
        : 100;

    res.status(200).json({
        success: true,
        data: {
            ordersLastHour,
            avgDeliveryTime: Math.round(avgDeliveryTime),
            cancellationRate,
            riderAcceptanceRate,
            timestamp: new Date()
        }
    });
});
