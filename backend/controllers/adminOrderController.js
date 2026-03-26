const Order = require('../models/Order');

// @desc    Get all orders (with filters)
// @route   GET /api/admin/orders
// @access  Private/Admin
exports.getAllOrders = async (req, res, next) => {
    try {
        const { status, restaurant, customer, startDate, endDate, search, page = 1, limit = 20 } = req.query;
        let query = {};

        if (status) query.status = status;
        if (restaurant) query.restaurant = restaurant;
        if (customer) query.customer = customer;

        if (startDate || endDate) {
            query.createdAt = {};
            if (startDate) query.createdAt.$gte = new Date(startDate);
            if (endDate) query.createdAt.$lte = new Date(endDate);
        }

        const skip = (page - 1) * limit;
        
        // If search term, we need to filter after populating
        if (search) {
            const allOrders = await Order.find(query)
                .populate('restaurant', 'name email phone location')
                .populate('customer', 'name email phone')
                .populate('rider', 'name phone')
                .sort('-createdAt');
            
            const searchLower = search.toLowerCase();
            const searchRegex = new RegExp(search, 'i');
            
            const filteredOrders = allOrders.filter(order => {
                const orderIdMatch = order._id.toString().toLowerCase().includes(searchLower);
                const orderIdShortMatch = order._id.toString().slice(-6).toLowerCase().includes(searchLower);
                const customerNameMatch = order.customer?.name?.match(searchRegex);
                const customerPhoneMatch = order.customer?.phone?.includes(search);
                const restaurantNameMatch = order.restaurant?.name?.match(searchRegex);
                return orderIdMatch || orderIdShortMatch || customerNameMatch || customerPhoneMatch || restaurantNameMatch;
            });
            
            const total = filteredOrders.length;
            const paginatedOrders = filteredOrders.slice(skip, skip + parseInt(limit));
            
            return res.status(200).json({
                success: true,
                count: paginatedOrders.length,
                pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
                data: paginatedOrders
            });
        }

        const orders = await Order.find(query)
            .populate('restaurant', 'name email phone location')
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

// @desc    Get specific order details
// @route   GET /api/admin/orders/:id
// @access  Private/Admin
exports.getOrderDetails = async (req, res, next) => {
    try {
        const order = await Order.findById(req.params.id)
            .populate('restaurant', 'name email phone location')
            .populate('customer', 'name email phone deliveryAddress')
            .populate('rider', 'name phone');

        if (!order) return res.status(404).json({ success: false, error: 'Order not found' });

        res.status(200).json({ success: true, data: order });
    } catch (err) {
        next(err);
    }
};

// @desc    Process Refund
// @route   POST /api/admin/orders/:id/refund
// @access  Private/Admin
exports.processRefund = async (req, res, next) => {
    try {
        const { note, amount } = req.body;
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        // Check if order can be refunded
        const refundableStatuses = ['pending', 'accepted', 'preparing', 'ready_for_pickup', 'delivered'];
        if (!refundableStatuses.includes(order.status)) {
            return res.status(400).json({ 
                success: false, 
                error: `Order cannot be refunded in ${order.status} status` 
            });
        }

        // Calculate refund amount
        const refundAmount = amount === 'partial' ? order.totalAmount / 2 : order.totalAmount;

        // Update order status to cancelled
        const previousStatus = order.status;
        order.status = 'cancelled';
        order.paymentStatus = 'refunded';
        order.cancellationReason = note || 'Admin processed refund';

        // Add to status history
        order.statusHistory.push({
            status: 'cancelled',
            timestamp: new Date(),
            note: `Refund processed by admin. Previous status: ${previousStatus}. Amount: Rs. ${refundAmount}. Reason: ${note || 'N/A'}`
        });

        // Add to transaction history
        order.transactionHistory.push({
            type: 'refund',
            status: 'completed',
            amount: refundAmount,
            gatewayResponse: { processedBy: 'admin', reason: note },
            timestamp: new Date()
        });

        await order.save();

        console.log(`💰 Refund processed for order ${order._id}: Rs. ${refundAmount}`);

        res.status(200).json({ 
            success: true, 
            message: 'Refund processed successfully',
            data: {
                orderId: order._id,
                refundAmount,
                previousStatus,
                newStatus: order.status
            }
        });
    } catch (err) {
        console.error('❌ Refund error:', err);
        next(err);
    }
};

// @desc    Resolve Dispute without refund
// @route   POST /api/admin/orders/:id/resolve-dispute
// @access  Private/Admin
exports.resolveDispute = async (req, res, next) => {
    try {
        const { note, resolutionStatus } = req.body;
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        const previousStatus = order.status;

        // Update status if provided
        if (resolutionStatus) {
            order.status = resolutionStatus;
        }

        // Add to status history
        order.statusHistory.push({
            status: order.status,
            timestamp: new Date(),
            note: `Dispute resolved by admin. Previous status: ${previousStatus}. Note: ${note || 'N/A'}`
        });

        await order.save();

        console.log(`✅ Dispute resolved for order ${order._id}: ${previousStatus} → ${order.status}`);

        res.status(200).json({ 
            success: true, 
            message: 'Dispute resolved',
            data: order 
        });
    } catch (err) {
        console.error('❌ Resolve dispute error:', err);
        next(err);
    }
};

// @desc    Update order status (admin override)
// @route   PUT /api/admin/orders/:id/status
// @access  Private/Admin
exports.updateOrderStatus = async (req, res, next) => {
    try {
        const { status, reason } = req.body;
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        const validStatuses = ['pending', 'accepted', 'preparing', 'ready_for_pickup', 'rider_assigned', 'rider_arrived', 'picked_up', 'on_the_way', 'delivered', 'cancelled'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ success: false, error: 'Invalid status value' });
        }

        const previousStatus = order.status;
        order.status = status;

        // Add to status history
        order.statusHistory.push({
            status,
            timestamp: new Date(),
            note: `Admin changed status from ${previousStatus} to ${status}${reason ? ` - ${reason}` : ''}`
        });

        await order.save();

        console.log(`📝 Admin updated order ${order._id}: ${previousStatus} → ${status}`);

        res.status(200).json({ 
            success: true, 
            message: 'Order status updated',
            data: order 
        });
    } catch (err) {
        console.error('Update order status error:', err);
        next(err);
    }
};
