const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');
const ErrorResponse = require('../utils/ErrorResponse');
const asyncHandler = require('../middleware/asyncHandler');
const pdf = require('html-pdf');
const path = require('path');

// @desc    Get financial overview
// @route   GET /api/restaurant/finance/overview
// @access  Private (Restaurant)
exports.getFinancialOverview = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const restaurant = req.restaurant;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);

    // Get orders for calculations
    const [todayOrders, thisMonthOrders, lastMonthOrders, allTimeOrders] = await Promise.all([
        Order.find({
            restaurantId,
            status: 'delivered',
            deliveredAt: { $gte: today }
        }),
        Order.find({
            restaurantId,
            status: 'delivered',
            deliveredAt: { $gte: thisMonth }
        }),
        Order.find({
            restaurantId,
            status: 'delivered',
            deliveredAt: { $gte: lastMonth, $lt: lastMonthEnd }
        }),
        Order.find({
            restaurantId,
            status: 'delivered'
        })
    ]);

    // Calculate revenues
    const todayGross = todayOrders.reduce((sum, o) => sum + o.subtotal, 0);
    const thisMonthGross = thisMonthOrders.reduce((sum, o) => sum + o.subtotal, 0);
    const lastMonthGross = lastMonthOrders.reduce((sum, o) => sum + o.subtotal, 0);
    const allTimeGross = allTimeOrders.reduce((sum, o) => sum + o.subtotal, 0);

    // Calculate net (after commission)
    const commission = restaurant.commission || 22;
    const todayNet = todayGross * (1 - commission / 100);
    const thisMonthNet = thisMonthGross * (1 - commission / 100);
    const lastMonthNet = lastMonthGross * (1 - commission / 100);
    const allTimeNet = allTimeGross * (1 - commission / 100);

    // Pending payouts
    const pendingPayouts = await Order.aggregate([
        {
            $match: {
                restaurantId: restaurantId,
                status: 'delivered',
                payoutStatus: { $ne: 'paid' }
            }
        },
        {
            $group: {
                _id: null,
                total: { $sum: '$subtotal' }
            }
        }
    ]);

    const pendingAmount = pendingPayouts[0]?.total 
        ? pendingPayouts[0].total * (1 - commission / 100)
        : 0;

    // Growth calculations
    const revenueGrowth = lastMonthGross > 0 
        ? Math.round(((thisMonthGross - lastMonthGross) / lastMonthGross) * 100)
        : 100;

    const orderGrowth = lastMonthOrders.length > 0
        ? Math.round(((thisMonthOrders.length - lastMonthOrders.length) / lastMonthOrders.length) * 100)
        : 100;

    res.status(200).json({
        success: true,
        data: {
            today: {
                orders: todayOrders.length,
                gross: Math.round(todayGross),
                net: Math.round(todayNet)
            },
            thisMonth: {
                orders: thisMonthOrders.length,
                gross: Math.round(thisMonthGross),
                net: Math.round(thisMonthNet),
                growth: revenueGrowth
            },
            lastMonth: {
                orders: lastMonthOrders.length,
                gross: Math.round(lastMonthGross),
                net: Math.round(lastMonthNet)
            },
            allTime: {
                orders: allTimeOrders.length,
                gross: Math.round(allTimeGross),
                net: Math.round(allTimeNet)
            },
            pendingPayout: Math.round(pendingAmount),
            commission,
            orderGrowth
        }
    });
});

// @desc    Get earnings history (chart data)
// @route   GET /api/restaurant/finance/earnings
// @access  Private (Restaurant)
exports.getEarningsHistory = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { period = 'week' } = req.query;
    const restaurant = req.restaurant;
    const commission = restaurant.commission || 22;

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
                restaurantId: restaurantId,
                status: 'delivered',
                deliveredAt: { $gte: startDate }
            }
        },
        {
            $group: {
                _id: { $dateToString: { format: groupFormat, date: '$deliveredAt' } },
                orders: { $sum: 1 },
                gross: { $sum: '$subtotal' }
            }
        },
        { $sort: { _id: 1 } }
    ]);

    const data = earnings.map(e => ({
        date: e._id,
        orders: e.orders,
        gross: Math.round(e.gross),
        net: Math.round(e.gross * (1 - commission / 100))
    }));

    res.status(200).json({
        success: true,
        data
    });
});

// @desc    Get transactions list
// @route   GET /api/restaurant/finance/transactions
// @access  Private (Restaurant)
exports.getTransactions = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const restaurant = req.restaurant;
    const commission = restaurant.commission || 22;

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const orders = await Order.find({
        restaurantId,
        status: 'delivered'
    })
        .populate('customerId', 'name')
        .sort('-deliveredAt')
        .skip(skip)
        .limit(limit);

    const total = await Order.countDocuments({
        restaurantId,
        status: 'delivered'
    });

    const transactions = orders.map(order => ({
        id: order._id,
        orderCode: order.orderCode,
        date: order.deliveredAt,
        customer: order.customerId?.name || 'Customer',
        gross: order.subtotal,
        commission: Math.round(order.subtotal * (commission / 100)),
        net: Math.round(order.subtotal * (1 - commission / 100)),
        paymentMethod: order.paymentMethod,
        payoutStatus: order.payoutStatus || 'pending'
    }));

    res.status(200).json({
        success: true,
        data: transactions,
        pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
        }
    });
});

// @desc    Get payouts history
// @route   GET /api/restaurant/finance/payouts
// @access  Private (Restaurant)
exports.getPayouts = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;

    // For now, simulate payouts from orders grouped by week
    // In production, you'd have a Payout model
    const orders = await Order.find({
        restaurantId,
        status: 'delivered',
        payoutStatus: 'paid'
    }).sort('-deliveredAt');

    // Group by week
    const payoutsByWeek = {};
    orders.forEach(order => {
        const date = new Date(order.deliveredAt);
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        const weekKey = weekStart.toISOString().split('T')[0];

        if (!payoutsByWeek[weekKey]) {
            payoutsByWeek[weekKey] = {
                weekStart: weekKey,
                orders: 0,
                amount: 0,
                status: 'completed'
            };
        }
        payoutsByWeek[weekKey].orders++;
        payoutsByWeek[weekKey].amount += order.subtotal * 0.78; // Net after commission
    });

    const payouts = Object.values(payoutsByWeek)
        .sort((a, b) => new Date(b.weekStart) - new Date(a.weekStart))
        .slice(0, 20);

    res.status(200).json({
        success: true,
        data: payouts
    });
});

// @desc    Request payout
// @route   POST /api/restaurant/finance/payouts/request
// @access  Private (Restaurant)
exports.requestPayout = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const restaurant = req.restaurant;

    // Calculate pending amount
    const pendingOrders = await Order.find({
        restaurantId,
        status: 'delivered',
        payoutStatus: { $ne: 'paid' }
    });

    const pendingAmount = pendingOrders.reduce(
        (sum, o) => sum + o.subtotal * (1 - (restaurant.commission || 22) / 100),
        0
    );

    if (pendingAmount < 1000) {
        return next(new ErrorResponse('Minimum payout amount is Rs. 1,000', 400));
    }

    // Mark orders as paid
    await Order.updateMany(
        {
            restaurantId,
            status: 'delivered',
            payoutStatus: { $ne: 'paid' }
        },
        { payoutStatus: 'paid', paidOutAt: new Date() }
    );

    res.status(200).json({
        success: true,
        data: {
            amount: Math.round(pendingAmount),
            orders: pendingOrders.length,
            message: 'Payout request submitted. Amount will be transferred within 3-5 business days.'
        }
    });
});

// @desc    Download invoice
// @route   GET /api/restaurant/finance/invoice/:orderId
// @access  Private (Restaurant)
exports.downloadInvoice = asyncHandler(async (req, res, next) => {
    const { orderId } = req.params;
    const restaurantId = req.restaurant._id;
    const restaurant = req.restaurant;

    const order = await Order.findOne({ _id: orderId, restaurantId })
        .populate('customerId', 'name email phone');

    if (!order) {
        return next(new ErrorResponse('Order not found', 404));
    }

    const commission = restaurant.commission || 22;
    const commissionAmount = Math.round(order.subtotal * (commission / 100));
    const netAmount = Math.round(order.subtotal - commissionAmount);

    // Generate HTML invoice
    const html = `
    <!DOCTYPE html>
    <html>
    <head>
        <style>
            body { font-family: Arial, sans-serif; padding: 40px; color: #333; }
            .header { text-align: center; margin-bottom: 40px; border-bottom: 2px solid #E21B70; padding-bottom: 20px; }
            .logo { font-size: 32px; font-weight: bold; color: #E21B70; }
            .invoice-title { font-size: 24px; margin-top: 10px; }
            .details { display: flex; justify-content: space-between; margin-bottom: 30px; }
            .section { margin-bottom: 20px; }
            .section h3 { color: #E21B70; margin-bottom: 10px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            th, td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; }
            th { background: #f5f5f5; }
            .total-row { font-weight: bold; font-size: 18px; }
            .footer { margin-top: 40px; text-align: center; color: #666; font-size: 12px; }
        </style>
    </head>
    <body>
        <div class="header">
            <div class="logo">FoodTiger</div>
            <div class="invoice-title">INVOICE</div>
        </div>

        <div class="details">
            <div class="section">
                <h3>From</h3>
                <p><strong>${restaurant.name}</strong></p>
                <p>${restaurant.address}</p>
                <p>${restaurant.city}</p>
            </div>
            <div class="section">
                <h3>Invoice Details</h3>
                <p><strong>Invoice #:</strong> INV-${order.orderCode}</p>
                <p><strong>Date:</strong> ${new Date(order.deliveredAt).toLocaleDateString()}</p>
                <p><strong>Order #:</strong> ${order.orderCode}</p>
            </div>
        </div>

        <table>
            <thead>
                <tr>
                    <th>Item</th>
                    <th>Qty</th>
                    <th>Price</th>
                    <th>Total</th>
                </tr>
            </thead>
            <tbody>
                ${order.items.map(item => `
                    <tr>
                        <td>${item.name}</td>
                        <td>${item.quantity}</td>
                        <td>Rs. ${item.price}</td>
                        <td>Rs. ${item.totalPrice}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>

        <div style="text-align: right;">
            <p><strong>Subtotal:</strong> Rs. ${order.subtotal}</p>
            <p><strong>Platform Commission (${commission}%):</strong> -Rs. ${commissionAmount}</p>
            <p class="total-row" style="color: #E21B70;">Net Amount: Rs. ${netAmount}</p>
        </div>

        <div class="footer">
            <p>This is a computer generated invoice from FoodTiger</p>
            <p>For support, contact: support@FoodTiger.pk</p>
        </div>
    </body>
    </html>
    `;

    // Generate PDF
    pdf.create(html, { format: 'A4' }).toBuffer((err, buffer) => {
        if (err) {
            return next(new ErrorResponse('Failed to generate invoice', 500));
        }

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=invoice-${order.orderCode}.pdf`);
        res.send(buffer);
    });
});

// @desc    Get financial summary for export
// @route   GET /api/restaurant/finance/export
// @access  Private (Restaurant)
exports.exportFinancialReport = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { startDate, endDate } = req.query;

    const query = {
        restaurantId,
        status: 'delivered'
    };

    if (startDate && endDate) {
        query.deliveredAt = {
            $gte: new Date(startDate),
            $lte: new Date(endDate)
        };
    }

    const orders = await Order.find(query)
        .populate('customerId', 'name')
        .sort('deliveredAt');

    // Generate CSV
    const csv = [
        'Order ID,Date,Customer,Gross Amount,Commission,Net Amount,Payment Method',
        ...orders.map(o => 
            `${o.orderCode},${new Date(o.deliveredAt).toLocaleDateString()},${o.customerId?.name || 'N/A'},${o.subtotal},${Math.round(o.subtotal * 0.22)},${Math.round(o.subtotal * 0.78)},${o.paymentMethod}`
        )
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=financial-report.csv');
    res.send(csv);
});

module.exports = exports;
