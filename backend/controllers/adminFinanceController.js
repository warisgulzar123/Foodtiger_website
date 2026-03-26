const Order = require('../models/Order');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');

// @desc    Get Finance Ledger Overview
// @route   GET /api/admin/finance/overview
// @access  Private/Admin
exports.getFinanceOverview = async (req, res, next) => {
    try {
        console.log('📊 Calculating finance overview from real order data...');
        
        // Use aggregation for accurate totals
        const stats = await Order.aggregate([
            { $match: { status: 'delivered' } },
            {
                $group: {
                    _id: null,
                    totalGross: { $sum: '$totalAmount' },
                    totalSubtotal: { $sum: '$subtotal' },
                    totalDeliveryFee: { $sum: '$deliveryFee' },
                    transactionCount: { $sum: 1 }
                }
            }
        ]);

        const result = stats[0] || { 
            totalGross: 0, 
            totalSubtotal: 0, 
            totalDeliveryFee: 0, 
            transactionCount: 0 
        };

        // Get average commission rate from restaurants
        const restaurants = await Restaurant.find({}, 'commission');
        const avgCommission = restaurants.length > 0 
            ? restaurants.reduce((sum, r) => sum + (r.commission || 15), 0) / restaurants.length 
            : 15;

        // Calculate platform revenue (commission on subtotal)
        const totalPlatformNet = Math.round(result.totalSubtotal * (avgCommission / 100));
        
        // Calculate restaurant payouts (subtotal - commission)
        const totalRestaurantPayoutOwed = result.totalSubtotal - totalPlatformNet;
        
        // Rider payouts are delivery fees
        const totalRiderPayoutOwed = result.totalDeliveryFee;

        console.log(`✅ GMV: Rs.${result.totalGross}, Platform: Rs.${totalPlatformNet}, Restaurant: Rs.${totalRestaurantPayoutOwed}, Rider: Rs.${totalRiderPayoutOwed}`);

        res.status(200).json({
            success: true,
            data: {
                totalGross: Math.round(result.totalGross),
                totalPlatformNet,
                totalRestaurantPayoutOwed: Math.round(totalRestaurantPayoutOwed),
                totalRiderPayoutOwed: Math.round(totalRiderPayoutOwed),
                transactionCount: result.transactionCount,
                avgCommissionRate: avgCommission
            }
        });
    } catch (err) {
        console.error('❌ Finance overview error:', err);
        next(err);
    }
};

// @desc    Get all individual historical financial logic (Simulated)
// @route   GET /api/admin/finance/transactions
// @access  Private/Admin
exports.getTransactions = async (req, res, next) => {
    try {
        const { page = 1, limit = 50 } = req.query;
        const skip = (page - 1) * limit;

        const orders = await Order.find({ status: 'delivered' })
            .select('_id totalAmount subtotal deliveryFee createdAt status customer restaurant')
            .populate('restaurant', 'name restaurantInfo.commissionRate')
            .skip(skip)
            .limit(parseInt(limit))
            .sort('-createdAt');

        const total = await Order.countDocuments({ status: 'delivered' });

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

// @desc    Get pending payouts from real order data
// @route   GET /api/admin/finance/payouts/pending
// @access  Private/Admin
exports.getPendingPayouts = async (req, res, next) => {
    try {
        console.log('💰 Calculating pending payouts from real order data...');
        
        // Get average commission rate
        const restaurants = await Restaurant.find({}, 'commission');
        const avgCommission = restaurants.length > 0 
            ? restaurants.reduce((sum, r) => sum + (r.commission || 15), 0) / restaurants.length 
            : 15;

        // Aggregate restaurant payouts from delivered orders
        const restaurantPayouts = await Order.aggregate([
            { 
                $match: { 
                    status: 'delivered',
                    payoutStatus: { $ne: 'paid' }  // Not yet paid out
                } 
            },
            {
                $group: {
                    _id: '$restaurant',
                    totalSubtotal: { $sum: '$subtotal' },
                    orderCount: { $sum: 1 }
                }
            },
            {
                $lookup: {
                    from: 'restaurants',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'restaurantData'
                }
            },
            { $unwind: { path: '$restaurantData', preserveNullAndEmptyArrays: true } },
            {
                $lookup: {
                    from: 'users',
                    localField: 'restaurantData.owner',
                    foreignField: '_id',
                    as: 'ownerData'
                }
            },
            { $unwind: { path: '$ownerData', preserveNullAndEmptyArrays: true } },
            {
                $project: {
                    _id: 1,
                    entityName: { $ifNull: ['$restaurantData.name', 'Unknown Restaurant'] },
                    entityType: { $literal: 'restaurant' },
                    totalSubtotal: 1,
                    orderCount: 1,
                    commissionRate: { $ifNull: ['$restaurantData.commission', avgCommission] },
                    bankInfoObject: '$ownerData.restaurantInfo.bankDetails'
                }
            }
        ]);

        // Aggregate rider payouts from delivered orders
        const riderPayouts = await Order.aggregate([
            { 
                $match: { 
                    status: 'delivered',
                    payoutStatus: { $ne: 'paid' },
                    rider: { $exists: true }
                } 
            },
            {
                $group: {
                    _id: '$rider',
                    totalDeliveryFee: { $sum: '$deliveryFee' },
                    orderCount: { $sum: 1 }
                }
            },
            {
                $lookup: {
                    from: 'users',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'riderData'
                }
            },
            { $unwind: { path: '$riderData', preserveNullAndEmptyArrays: true } },
            {
                $project: {
                    _id: 1,
                    entityName: { $ifNull: ['$riderData.name', 'Unknown Rider'] },
                    entityType: { $literal: 'rider' },
                    totalDeliveryFee: 1,
                    orderCount: 1,
                    bankInfoObject: '$riderData.riderInfo.bankDetails'
                }
            }
        ]);

        // Helper to format bank info as string
        const formatBankInfo = (bankObj) => {
            if (!bankObj || typeof bankObj !== 'object') return 'Bank details pending';
            const method = bankObj.paymentMethod || 'Bank';
            const account = bankObj.accountNumber ? `****${bankObj.accountNumber.slice(-4)}` : '';
            const title = bankObj.accountTitle || '';
            if (method === 'JazzCash' || method === 'EasyPaisa') {
                return `${method} - ${account || title}`;
            }
            return `${bankObj.bankName || method} - ${title} ${account}`.trim();
        };

        // Calculate actual payout amounts for restaurants (subtotal - commission)
        const restaurantPayoutsFinal = restaurantPayouts.map(p => ({
            _id: p._id,
            entityName: p.entityName,
            entityType: 'restaurant',
            amount: Math.round(p.totalSubtotal * (1 - p.commissionRate / 100)),
            orderCount: p.orderCount,
            bankInfo: formatBankInfo(p.bankInfoObject)
        }));

        // Rider payouts are just delivery fees
        const riderPayoutsFinal = riderPayouts.map(p => ({
            _id: p._id,
            entityName: p.entityName,
            entityType: 'rider',
            amount: Math.round(p.totalDeliveryFee || 0),
            orderCount: p.orderCount,
            bankInfo: formatBankInfo(p.bankInfoObject)
        }));

        const allPayouts = [...restaurantPayoutsFinal, ...riderPayoutsFinal];
        
        console.log(`✅ Found ${allPayouts.length} pending payouts (${restaurantPayoutsFinal.length} restaurants, ${riderPayoutsFinal.length} riders)`);

        res.status(200).json({ 
            success: true, 
            data: allPayouts,
            summary: {
                totalRestaurants: restaurantPayoutsFinal.length,
                totalRiders: riderPayoutsFinal.length,
                totalRestaurantAmount: restaurantPayoutsFinal.reduce((sum, p) => sum + p.amount, 0),
                totalRiderAmount: riderPayoutsFinal.reduce((sum, p) => sum + p.amount, 0)
            }
        });
    } catch (err) {
        console.error('❌ Pending payouts error:', err);
        next(err);
    }
};

// @desc    Process Payout Requests - Mark orders as paid
// @route   POST /api/admin/finance/payouts/process
// @access  Private/Admin
exports.processPayouts = async (req, res, next) => {
    try {
        const { payoutIds } = req.body;
        
        if (!payoutIds || payoutIds.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No payout IDs provided'
            });
        }

        console.log(`💸 Processing ${payoutIds.length} payouts...`);

        // Mark all delivered orders for these restaurants/riders as paid
        const restaurantIds = payoutIds.filter(id => id.length === 24); // MongoDB ObjectId length
        const riderIds = payoutIds.filter(id => id.length === 24);

        // Update restaurant orders
        if (restaurantIds.length > 0) {
            await Order.updateMany(
                { 
                    restaurant: { $in: restaurantIds },
                    status: 'delivered',
                    payoutStatus: { $ne: 'paid' }
                },
                { $set: { payoutStatus: 'paid', paidAt: new Date() } }
            );
        }

        // Update rider orders
        if (riderIds.length > 0) {
            await Order.updateMany(
                { 
                    rider: { $in: riderIds },
                    status: 'delivered',
                    payoutStatus: { $ne: 'paid' }
                },
                { $set: { payoutStatus: 'paid', paidAt: new Date() } }
            );
        }

        console.log(`✅ Payouts processed successfully for ${payoutIds.length} entities`);

        res.status(200).json({
            success: true,
            message: `Successfully processed payouts for ${payoutIds.length} entities. Orders marked as paid.`
        });
    } catch (err) {
        console.error('❌ Process payouts error:', err);
        next(err);
    }
};

// @desc    Generate Finance Report (exporting mocked logic)
// @route   GET /api/admin/finance/reports
// @access  Private/Admin
exports.generateReport = async (req, res, next) => {
    try {
        const { from, to } = req.query;
        res.status(200).json({
            success: true,
            data: { reportUrl: 'https://cdn.foodtiger.com/reports/admin_financial_export.pdf', dateRange: { from, to } }
        });
    } catch (err) {
        next(err);
    }
};
