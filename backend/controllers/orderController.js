const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');
const MenuCategory = require('../models/MenuCategory');
const ErrorResponse = require('../utils/ErrorResponse');
const { 
    calculateDistance, 
    calculateFinalDeliveryFee, 
    calculateETA 
} = require('../utils/deliveryCalculator');

// @desc    Validate cart before checkout
// @route   POST /api/orders/validate-cart
// @access  Private
exports.validateCart = async (req, res, next) => {
    try {
        console.log('🔍 validateCart called with body keys:', Object.keys(req.body));
        const { restaurantId, items, deliveryAddress, address } = req.body;
        
        // Support both address and deliveryAddress for compatibility
        const deliveryAddr = deliveryAddress || address;
        
        if (!restaurantId) {
            return res.status(400).json({ success: false, error: 'Restaurant ID is required' });
        }
        
        if (!items || !items.length) {
            return res.status(400).json({ success: false, error: 'Cart items are required' });
        }

        // Check if restaurant exists and is open
        const restaurant = await Restaurant.findById(restaurantId);
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        if (!restaurant.isOpen) {
            return res.status(400).json({ success: false, error: 'Restaurant is currently closed' });
        }

        // Since items are embedded inside categories, we query Categories first
        const categories = await MenuCategory.find({ restaurant: restaurantId });

        // Build a flat map of items for fast lookup
        const menuItemsMap = {};
        categories.forEach(cat => {
            cat.items.forEach(item => {
                menuItemsMap[item._id.toString()] = item;
            });
        });

        // Validate items and calculate totals
        let subtotal = 0;
        const validatedItems = [];

        for (const item of items) {
            const menuItem = menuItemsMap[item.itemId];

            if (!menuItem) {
                return res.status(404).json({
                    success: false,
                    error: `Item not found in this restaurant`
                });
            }

            if (!menuItem.isAvailable) {
                return res.status(400).json({
                    success: false,
                    error: `${menuItem.name} is currently unavailable`
                });
            }

            let itemTotal = menuItem.price * item.quantity;

            // Add customization prices wrapper based on our schema
            let validatedCustomizations = [];
            if (item.customizations && Array.isArray(item.customizations)) {
                // Logic to validate requested customizations against menuItem schema
                // For now, we trust the incoming client calculation or do simplified mapping
                item.customizations.forEach(cust => {
                    let custTotal = 0;
                    const validOptions = [];
                    if (cust.options && Array.isArray(cust.options)) {
                        cust.options.forEach(opt => {
                            custTotal += (opt.price * item.quantity);
                            validOptions.push({ name: opt.name, price: opt.price });
                        });
                    }
                    itemTotal += custTotal;
                    validatedCustomizations.push({ title: cust.title, options: validOptions });
                });
            }

            validatedItems.push({
                menuItem: menuItem._id,
                name: menuItem.name,
                quantity: item.quantity,
                price: menuItem.price,
                customizations: validatedCustomizations,
                specialInstructions: item.specialInstructions || '',
                itemTotal: itemTotal, // Total for this item row
                image: menuItem.image?.url
            });

            subtotal += itemTotal;
        }

        // Check minimum order
        if (subtotal < restaurant.minimumOrder) {
            return res.status(400).json({
                success: false,
                error: `Minimum order is Rs. ${restaurant.minimumOrder}`
            });
        }

        // Calculate delivery fee based on distance
        let deliveryFeeData = { finalFee: 50, isFirstOrder: false, distance: 0 };
        
        // Get restaurant location
        const restaurantLat = restaurant.location?.coordinates?.[1];
        const restaurantLng = restaurant.location?.coordinates?.[0];
        
        // Get customer location from delivery address
        const customerLat = deliveryAddr?.lat;
        const customerLng = deliveryAddr?.lng;
        
        if (restaurantLat && restaurantLng && customerLat && customerLng) {
            // Calculate distance
            const distance = calculateDistance(restaurantLat, restaurantLng, customerLat, customerLng);
            
            // Calculate delivery fee with first order check
            // Use optional chaining in case user is not authenticated
            const userId = req.user?.id || null;
            deliveryFeeData = await calculateFinalDeliveryFee(userId, distance);
            
            if (!deliveryFeeData.success) {
                return res.status(400).json({
                    success: false,
                    error: deliveryFeeData.error
                });
            }
        } else {
            console.warn('⚠️ Missing coordinates for distance calculation, using default fee');
        }

        const deliveryFee = deliveryFeeData.finalFee;
        const total = subtotal + deliveryFee;

        // Calculate ETA
        const eta = calculateETA(deliveryFeeData.distance);

        console.log('✅ Cart validated successfully:', {
            subtotal,
            deliveryFee,
            distance: deliveryFeeData.distance,
            isFirstOrder: deliveryFeeData.isFirstOrder,
            total
        });

        res.status(200).json({
            success: true,
            data: {
                restaurantId,
                restaurantName: restaurant.name,
                items: validatedItems,
                subtotal,
                deliveryFee,
                deliveryFeeBreakdown: {
                    baseFee: deliveryFeeData.baseFee,
                    distanceFee: deliveryFeeData.distanceFee,
                    distance: deliveryFeeData.distance,
                    isFirstOrder: deliveryFeeData.isFirstOrder,
                    message: deliveryFeeData.message
                },
                total,
                eta,
                address: deliveryAddr,
                isValid: true
            }
        });
    } catch (error) {
        console.error('❌ validateCart error:', error);
        next(error);
    }
};

// @desc    Create new order
// @route   POST /api/orders
// @access  Private
exports.createOrder = async (req, res, next) => {
    try {
        const { restaurantId, items, subtotal, deliveryFee, total, deliveryAddress, paymentMethod, deliveryFeeBreakdown } = req.body;

        // Get restaurant for distance calculation
        const restaurant = await Restaurant.findById(restaurantId);
        
        // Calculate distance and ETA for the order
        let distance = 0;
        let eta = null;
        
        if (restaurant?.location?.coordinates && deliveryAddress?.lat && deliveryAddress?.lng) {
            distance = calculateDistance(
                restaurant.location.coordinates[1],
                restaurant.location.coordinates[0],
                deliveryAddress.lat,
                deliveryAddress.lng
            );
            eta = calculateETA(distance);
        }

        // Create order
        const order = await Order.create({
            customer: req.user.id,
            restaurant: restaurantId,
            items,
            subtotal,
            deliveryFee,
            totalAmount: total,
            deliveryAddress: deliveryAddress,
            paymentMethod,
            status: 'pending',
            distance, // Store distance for reference
            eta: eta?.duration, // Store ETA in minutes
            isFirstOrder: deliveryFeeBreakdown?.isFirstOrder || false,
            statusHistory: [{
                status: 'pending',
                timestamp: new Date(),
                note: 'Order placed'
            }]
        });

        // Populate order with details
        await order.populate('restaurant', 'name phone location address');
        await order.populate('customer', 'name phone');

        // Emit socket event to restaurant (using app.get('io'))
        const io = req.app.get('io');
        if (io) {
            io.to(`restaurant_${restaurantId}`).emit('new_order', order);

            // Notify nearby riders about the new order
            try {
                const { notifyNearbyRiders } = require('../socket/socketServer');
                if (notifyNearbyRiders) {
                    console.log('🔔 Calling notifyNearbyRiders for new order:', order._id);
                    const notifiedCount = await notifyNearbyRiders(io, order);
                    console.log(`📢 Notified ${notifiedCount} riders about new order`);
                } else {
                    console.warn('⚠️ notifyNearbyRiders function not found');
                }
            } catch (notifyError) {
                console.error('❌ Error notifying riders:', notifyError);
            }
        } else {
            console.warn('⚠️ Socket.io not available for order notifications');
        }

        res.status(201).json({
            success: true,
            data: order
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get logged in user's orders
// @route   GET /api/orders
// @access  Private
exports.getMyOrders = async (req, res, next) => {
    try {
        const orders = await Order.find({ customer: req.user.id })
            .populate('restaurant', 'name logo coverImage')
            .sort('-createdAt');

        res.status(200).json({
            success: true,
            count: orders.length,
            data: orders
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get single order by ID
// @route   GET /api/orders/:id
// @access  Private
exports.getOrderById = async (req, res, next) => {
    try {
        const order = await Order.findById(req.params.id)
            .populate('restaurant', 'name phone logo coverImage address location cuisine deliveryTime')
            .populate('customer', 'name phone email')
            .populate('rider', 'name phone avatar email riderInfo.vehicleNumber riderInfo.vehicleType rating totalDeliveries');

        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        // Check if user owns this order or is admin or is the assigned rider
        const isOwner = order.customer._id.toString() === req.user.id;
        const isAdmin = req.user.role === 'admin';
        const isRestaurantOwner = order.restaurant._id.toString() === req.user.restaurantId;
        const isAssignedRider = order.rider && order.rider._id.toString() === req.user.id;

        if (!isOwner && !isAdmin && !isRestaurantOwner && !isAssignedRider) {
            return res.status(403).json({ success: false, error: 'Not authorized' });
        }

        res.status(200).json({
            success: true,
            data: order
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Cancel order
// @route   PUT /api/orders/:id/cancel
// @access  Private
exports.cancelOrder = async (req, res, next) => {
    try {
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        // Check if customer owns this order
        if (order.customer.toString() !== req.user.id) {
            return res.status(403).json({ success: false, error: 'Not authorized' });
        }

        // Check if order can be cancelled (only pending status)
        if (order.status !== 'pending') {
            return res.status(400).json({
                success: false,
                error: 'Order cannot be cancelled at this stage'
            });
        }

        order.status = 'cancelled';
        order.cancellationReason = req.body.reason || 'Cancelled by customer';

        order.statusHistory.push({
            status: 'cancelled',
            timestamp: new Date(),
            note: order.cancellationReason
        });

        await order.save();

        // Emit socket event for order status update
        const io = req.app.get('io');
        if (io) {
            io.to(`order_${order._id}`).emit('status_update', {
                orderId: order._id,
                status: 'cancelled'
            });
            // Also notify restaurant
            io.to(`restaurant_${order.restaurant}`).emit('order_status_update', {
                orderId: order._id,
                status: 'cancelled'
            });
        }

        res.status(200).json({
            success: true,
            data: order
        });
    } catch (error) {
        next(error);
    }
};
