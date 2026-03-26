const RiderProfile = require('../models/RiderProfile');
const Order = require('../models/Order');
const ErrorResponse = require('../utils/ErrorResponse');
const asyncHandler = require('../middleware/asyncHandler');
const redis = require('../config/redis');

// @desc    Get rider earnings overview
// @route   GET /api/rider/earnings/overview
// @access  Private (Rider)
exports.getEarningsOverview = asyncHandler(async (req, res, next) => {
    const riderId = req.user._id;

    const riderProfile = await RiderProfile.findOne({ userId: riderId });
    if (!riderProfile) {
        return next(new ErrorResponse('Rider profile not found', 404));
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const thisWeek = new Date(today);
    thisWeek.setDate(thisWeek.getDate() - 7);

    const thisMonth = new Date(today);
    thisMonth.setDate(1);

    // Get delivered orders
    const [todayOrders, weekOrders, monthOrders] = await Promise.all([
        Order.find({
            riderId,
            status: 'delivered',
            deliveredAt: { $gte: today }
        }),
        Order.find({
            riderId,
            status: 'delivered',
            deliveredAt: { $gte: thisWeek }
        }),
        Order.find({
            riderId,
            status: 'delivered',
            deliveredAt: { $gte: thisMonth }
        })
    ]);

    // Calculate earnings (80% of delivery fee goes to rider)
    const calcEarnings = (orders) => orders.reduce((sum, o) => sum + Math.round((o.deliveryFee || 0) * 0.8), 0);

    const todayEarnings = calcEarnings(todayOrders);
    const weekEarnings = calcEarnings(weekOrders);
    const monthEarnings = calcEarnings(monthOrders);

    // Available balance (total - already withdrawn)
    const totalEarnings = riderProfile.stats?.totalEarnings || 0;
    const withdrawnAmount = riderProfile.withdrawals
        ?.filter(w => w.status === 'completed')
        .reduce((sum, w) => sum + w.amount, 0) || 0;
    const availableBalance = totalEarnings - withdrawnAmount;

    res.status(200).json({
        success: true,
        data: {
            todayEarnings,
            todayDeliveries: todayOrders.length,
            weekEarnings,
            weekDeliveries: weekOrders.length,
            monthEarnings,
            monthDeliveries: monthOrders.length,
            totalEarnings,
            totalDeliveries: riderProfile.stats?.totalDeliveries || 0,
            availableBalance: Math.max(availableBalance, 0),
            averageRating: riderProfile.stats?.averageRating || 0,
            completionRate: riderProfile.stats?.completionRate || 100
        }
    });
});

// @desc    Get earnings history
// @route   GET /api/rider/earnings/history
// @access  Private (Rider)
exports.getEarningsHistory = asyncHandler(async (req, res, next) => {
    const riderId = req.user._id;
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

    const earnings = await Order.aggregate([
        {
            $match: {
                riderId: riderId,
                status: 'delivered',
                deliveredAt: { $gte: startDate }
            }
        },
        {
            $group: {
                _id: { $dateToString: { format: groupFormat, date: '$deliveredAt' } },
                deliveries: { $sum: 1 },
                earnings: { $sum: { $multiply: ['$deliveryFee', 0.8] } },
                tips: { $sum: '$tip' }
            }
        },
        { $sort: { _id: 1 } }
    ]);

    const data = earnings.map(e => ({
        date: e._id,
        deliveries: e.deliveries,
        earnings: Math.round(e.earnings),
        tips: Math.round(e.tips || 0),
        total: Math.round(e.earnings + (e.tips || 0))
    }));

    res.status(200).json({
        success: true,
        data
    });
});

// @desc    Get withdrawal methods
// @route   GET /api/rider/earnings/withdrawal-methods
// @access  Private (Rider)
exports.getWithdrawalMethods = asyncHandler(async (req, res, next) => {
    const riderId = req.user._id;

    const riderProfile = await RiderProfile.findOne({ userId: riderId });
    if (!riderProfile) {
        return next(new ErrorResponse('Rider profile not found', 404));
    }

    const methods = [];

    // Bank Account
    if (riderProfile.bankDetails?.accountNumber) {
        methods.push({
            type: 'bank',
            name: riderProfile.bankDetails.bankName || 'Bank Account',
            details: `****${riderProfile.bankDetails.accountNumber.slice(-4)}`,
            accountTitle: riderProfile.bankDetails.accountTitle,
            iban: riderProfile.bankDetails.iban
        });
    }

    // JazzCash
    if (riderProfile.bankDetails?.jazzCashNumber) {
        methods.push({
            type: 'jazzcash',
            name: 'JazzCash',
            details: `****${riderProfile.bankDetails.jazzCashNumber.slice(-4)}`
        });
    }

    // EasyPaisa
    if (riderProfile.bankDetails?.easyPaisaNumber) {
        methods.push({
            type: 'easypaisa',
            name: 'EasyPaisa',
            details: `****${riderProfile.bankDetails.easyPaisaNumber.slice(-4)}`
        });
    }

    res.status(200).json({
        success: true,
        data: methods
    });
});

// @desc    Add/Update withdrawal method
// @route   POST /api/rider/earnings/withdrawal-methods
// @access  Private (Rider)
exports.addWithdrawalMethod = asyncHandler(async (req, res, next) => {
    const riderId = req.user._id;
    const { type, accountTitle, accountNumber, bankName, iban, mobileNumber } = req.body;

    const riderProfile = await RiderProfile.findOne({ userId: riderId });
    if (!riderProfile) {
        return next(new ErrorResponse('Rider profile not found', 404));
    }

    if (!riderProfile.bankDetails) {
        riderProfile.bankDetails = {};
    }

    switch (type) {
        case 'bank':
            if (!accountTitle || !accountNumber || !bankName) {
                return next(new ErrorResponse('Account title, number, and bank name are required', 400));
            }
            riderProfile.bankDetails.accountTitle = accountTitle;
            riderProfile.bankDetails.accountNumber = accountNumber;
            riderProfile.bankDetails.bankName = bankName;
            riderProfile.bankDetails.iban = iban;
            break;

        case 'jazzcash':
            if (!mobileNumber) {
                return next(new ErrorResponse('Mobile number is required', 400));
            }
            riderProfile.bankDetails.jazzCashNumber = mobileNumber;
            break;

        case 'easypaisa':
            if (!mobileNumber) {
                return next(new ErrorResponse('Mobile number is required', 400));
            }
            riderProfile.bankDetails.easyPaisaNumber = mobileNumber;
            break;

        default:
            return next(new ErrorResponse('Invalid withdrawal method type', 400));
    }

    riderProfile.bankDetails.preferredMethod = type;
    await riderProfile.save();

    res.status(200).json({
        success: true,
        message: 'Withdrawal method saved successfully'
    });
});

// @desc    Request withdrawal
// @route   POST /api/rider/earnings/withdraw
// @access  Private (Rider)
exports.requestWithdrawal = asyncHandler(async (req, res, next) => {
    const riderId = req.user._id;
    const { amount, method } = req.body;

    if (!amount || amount < 500) {
        return next(new ErrorResponse('Minimum withdrawal amount is Rs. 500', 400));
    }

    const riderProfile = await RiderProfile.findOne({ userId: riderId });
    if (!riderProfile) {
        return next(new ErrorResponse('Rider profile not found', 404));
    }

    // Calculate available balance
    const totalEarnings = riderProfile.stats?.totalEarnings || 0;
    const withdrawnAmount = riderProfile.withdrawals
        ?.filter(w => w.status === 'completed' || w.status === 'processing')
        .reduce((sum, w) => sum + w.amount, 0) || 0;
    const availableBalance = totalEarnings - withdrawnAmount;

    if (amount > availableBalance) {
        return next(new ErrorResponse(`Insufficient balance. Available: Rs. ${availableBalance}`, 400));
    }

    // Validate withdrawal method
    const methodMap = {
        bank: 'accountNumber',
        jazzcash: 'jazzCashNumber',
        easypaisa: 'easyPaisaNumber'
    };

    if (!riderProfile.bankDetails?.[methodMap[method]]) {
        return next(new ErrorResponse(`Please add ${method} details first`, 400));
    }

    // Create withdrawal request
    const withdrawal = {
        amount,
        method,
        status: 'pending',
        requestedAt: new Date()
    };

    if (!riderProfile.withdrawals) {
        riderProfile.withdrawals = [];
    }

    riderProfile.withdrawals.push(withdrawal);
    await riderProfile.save();

    // Clear cached stats
    await redis.del(`rider:${riderId}:stats`);

    res.status(200).json({
        success: true,
        data: {
            amount,
            method,
            status: 'pending',
            message: 'Withdrawal request submitted. Processing time: 1-3 business days.'
        }
    });
});

// @desc    Get withdrawal history
// @route   GET /api/rider/earnings/withdrawals
// @access  Private (Rider)
exports.getWithdrawalHistory = asyncHandler(async (req, res, next) => {
    const riderId = req.user._id;

    const riderProfile = await RiderProfile.findOne({ userId: riderId });
    if (!riderProfile) {
        return next(new ErrorResponse('Rider profile not found', 404));
    }

    const withdrawals = (riderProfile.withdrawals || [])
        .sort((a, b) => new Date(b.requestedAt) - new Date(a.requestedAt))
        .slice(0, 20)
        .map(w => ({
            id: w._id,
            amount: w.amount,
            method: w.method,
            status: w.status,
            transactionId: w.transactionId,
            requestedAt: w.requestedAt,
            processedAt: w.processedAt
        }));

    res.status(200).json({
        success: true,
        data: withdrawals
    });
});

// @desc    Get recent deliveries with earnings
// @route   GET /api/rider/earnings/deliveries
// @access  Private (Rider)
exports.getRecentDeliveries = asyncHandler(async (req, res, next) => {
    const riderId = req.user._id;
    const limit = parseInt(req.query.limit) || 20;

    const orders = await Order.find({
        riderId,
        status: 'delivered'
    })
        .populate('restaurantId', 'name')
        .sort('-deliveredAt')
        .limit(limit);

    const deliveries = orders.map(order => ({
        id: order._id,
        orderCode: order.orderCode,
        restaurant: order.restaurantId?.name || 'Restaurant',
        deliveredAt: order.deliveredAt,
        deliveryFee: order.deliveryFee,
        earnings: Math.round(order.deliveryFee * 0.8),
        tip: order.tip || 0,
        total: Math.round(order.deliveryFee * 0.8) + (order.tip || 0)
    }));

    res.status(200).json({
        success: true,
        data: deliveries
    });
});

// @desc    Get earnings breakdown
// @route   GET /api/rider/earnings/breakdown
// @access  Private (Rider)
exports.getEarningsBreakdown = asyncHandler(async (req, res, next) => {
    const riderId = req.user._id;

    const orders = await Order.find({
        riderId,
        status: 'delivered'
    });

    const breakdown = {
        deliveryFees: 0,
        tips: 0,
        bonuses: 0,
        penalties: 0
    };

    orders.forEach(order => {
        breakdown.deliveryFees += Math.round((order.deliveryFee || 0) * 0.8);
        breakdown.tips += order.tip || 0;
    });

    // Get bonuses and penalties from rider profile
    const riderProfile = await RiderProfile.findOne({ userId: riderId });
    if (riderProfile?.earnings) {
        riderProfile.earnings.forEach(e => {
            if (e.type === 'bonus') breakdown.bonuses += e.amount;
            if (e.type === 'penalty') breakdown.penalties += e.amount;
        });
    }

    breakdown.total = breakdown.deliveryFees + breakdown.tips + breakdown.bonuses - breakdown.penalties;

    res.status(200).json({
        success: true,
        data: breakdown
    });
});

module.exports = exports;
