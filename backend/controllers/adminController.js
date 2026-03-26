const User = require('../models/User');
const Order = require('../models/Order');
const ErrorResponse = require('../utils/ErrorResponse');

// --- DASHBOARD --- //

// @desc    Get top-level system KPI stats
// @route   GET /api/admin/dashboard
// @access  Private/Admin
exports.getDashboardStats = async (req, res, next) => {
    try {
        const totalUsers = await User.countDocuments({ role: 'customer' });
        const totalRestaurants = await User.countDocuments({ role: 'restaurant' });
        const totalRiders = await User.countDocuments({ role: 'rider' });
        const totalOrders = await Order.countDocuments();

        // Aggregate total pipeline revenue (all delivered orders)
        const revenueAgg = await Order.aggregate([
            { $match: { status: 'delivered' } },
            { $group: { _id: null, totalRevenue: { $sum: '$totalAmount' } } }
        ]);

        const totalRevenue = revenueAgg.length > 0 ? revenueAgg[0].totalRevenue : 0;

        res.status(200).json({
            success: true,
            data: { totalUsers, totalRestaurants, totalRiders, totalOrders, totalRevenue }
        });
    } catch (err) {
        next(err);
    }
};

// --- USER & RESTAURANT QA MANAGEMENT --- //

// @desc    Get all users based on role filter
// @route   GET /api/admin/users
// @access  Private/Admin
exports.getUsers = async (req, res, next) => {
    try {
        const { role, status, page = 1, limit = 20 } = req.query;
        let query = {};
        if (role) query.role = role;
        if (status) query.status = status;

        const skip = (page - 1) * limit;
        const users = await User.find(query)
            .select('-password -__v -resetPasswordToken -resetPasswordExpire')
            .skip(skip)
            .limit(parseInt(limit))
            .sort('-createdAt');

        const total = await User.countDocuments(query);

        res.status(200).json({
            success: true,
            count: users.length,
            pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
            data: users
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Approve or reject a pending restaurant partner
// @route   PUT /api/admin/restaurants/:id/approve
// @access  Private/Admin
exports.moderateRestaurant = async (req, res, next) => {
    try {
        const { action, commissionRate } = req.body; // action: 'approve' | 'reject'

        const user = await User.findById(req.params.id);
        if (!user || user.role !== 'restaurant') {
            return res.status(404).json({ success: false, error: 'Restaurant account not found' });
        }

        if (action === 'approve') {
            user.status = 'active';
            if (commissionRate) user.restaurantInfo.commissionRate = commissionRate;
            // Note: in a real app, send approval email here
        } else if (action === 'reject') {
            user.status = 'suspended';
            // Note: Realistically, you would also save a rejection reason string
        } else {
            return res.status(400).json({ success: false, error: 'Invalid moderation action' });
        }

        await user.save();

        res.status(200).json({ success: true, data: user });
    } catch (err) {
        next(err);
    }
};

// @desc    Toggle user status globally (Suspend/Activate)
// @route   PUT /api/admin/users/:id/status
// @access  Private/Admin
exports.toggleUserStatus = async (req, res, next) => {
    try {
        const { status } = req.body; // 'active', 'suspended'
        const user = await User.findById(req.params.id);

        if (!user) return res.status(404).json({ success: false, error: 'User not found' });

        user.status = status;
        await user.save();

        res.status(200).json({ success: true, data: user });
    } catch (err) {
        next(err);
    }
};

// --- ORDER DISPUTE MANAGEMENT --- //

// @desc    Get all orders (with filters like status=disputed)
// @route   GET /api/admin/orders
// @access  Private/Admin
exports.getOrders = async (req, res, next) => {
    try {
        const { status, page = 1, limit = 20 } = req.query;
        let query = {};
        if (status) query.status = status;

        const skip = (page - 1) * limit;
        const orders = await Order.find(query)
            .populate('restaurant', 'name email phone')
            .populate('customer', 'name email phone')
            .populate('rider', 'name phone')
            .skip(skip)
            .limit(parseInt(limit))
            .sort('-createdAt');

        const total = await Order.countDocuments(query);

        res.status(200).json({
            success: true,
            count: orders.length,
            pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
            data: orders
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Create a manual refund / issue resolution
// @route   POST /api/admin/orders/:id/refund
// @access  Private/Admin
exports.processDispute = async (req, res, next) => {
    try {
        const { action, note } = req.body; // 'refund', 'resolved'

        const order = await Order.findById(req.params.id);
        if (!order) return res.status(404).json({ success: false, error: 'Order not found' });

        if (action === 'refund') {
            order.status = 'cancelled'; // Or specific 'refunded' state
            // Stripe/Payment Gateway API Refund Logic would execute here
        } else if (action === 'resolved') {
            // Keep existing state, just log the note
        } else {
            return res.status(400).json({ success: false, error: 'Invalid action' });
        }

        order.timeline.push({
            status: order.status,
            timestamp: new Date(),
            note: `Admin Action: ${action} - ${note}`
        });

        await order.save();
        res.status(200).json({ success: true, data: order });
    } catch (err) {
        next(err);
    }
};

// --- FINANCE & LEDGER --- //

// @desc    Get total system ledger logic
// @route   GET /api/admin/finance/overview
// @access  Private/Admin
exports.getFinanceOverview = async (req, res, next) => {
    try {
        // Calculate split. Platform takes 15% (mock default commission),
        // Restaurant takes 85%, Rider takes DeliveryFee

        const orders = await Order.find({ status: 'delivered' }).populate('restaurant', 'restaurantInfo.commissionRate');

        let totalGross = 0;
        let totalPlatformNet = 0;
        let totalRestaurantPayoutOwed = 0;
        let totalRiderPayoutOwed = 0;

        orders.forEach(order => {
            totalGross += order.totalAmount;
            const sub = order.subtotal;
            const commissionRate = order.restaurant?.restaurantInfo?.commissionRate || 15;

            const platformCut = sub * (commissionRate / 100);
            const restaurantCut = sub - platformCut;

            totalPlatformNet += platformCut;
            totalRestaurantPayoutOwed += restaurantCut;
            totalRiderPayoutOwed += (order.deliveryFee || 0);
        });

        res.status(200).json({
            success: true,
            data: {
                totalGross,
                totalPlatformNet,
                totalRestaurantPayoutOwed,
                totalRiderPayoutOwed,
                transactionCount: orders.length
            }
        });
    } catch (err) {
        next(err);
    }
};
