const User = require('../models/User');
const Order = require('../models/Order');
const RiderProfile = require('../models/RiderProfile');
const ErrorResponse = require('../utils/ErrorResponse');
const redis = require('../config/redis');

// Helper function to calculate distance between two points (Haversine formula)
const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

// @desc    Get rider status for dashboard
// @route   GET /api/rider/status
// @access  Private/Rider
exports.getRiderStatus = async (req, res, next) => {
    try {
        const userId = req.user.id || req.user._id;

        const user = await User.findById(userId).select('status statusReason name email phone createdAt');
        if (!user) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }

        const riderProfile = await RiderProfile.findOne({ userId });

        // Determine current step
        let currentStep = 1;
        if (riderProfile?.documents?.submittedAt) currentStep = 3;
        if (riderProfile?.vehicleInfo?.type) currentStep = 4;
        if (riderProfile?.bankDetails?.preferredMethod) currentStep = 'complete';

        res.status(200).json({
            success: true,
            data: {
                status: user.status,
                statusReason: user.statusReason,
                name: user.name,
                email: user.email,
                phone: user.phone,
                hasProfile: !!riderProfile,
                documentsSubmitted: !!riderProfile?.documents?.submittedAt,
                applicationStatus: riderProfile?.applicationStatus || 'draft',
                submittedAt: riderProfile?.documents?.submittedAt || riderProfile?.createdAt,
                currentStep,
                vehicleInfo: riderProfile?.vehicleInfo || null,
                bankDetails: riderProfile?.bankDetails ? {
                    preferredMethod: riderProfile.bankDetails.preferredMethod,
                    bankName: riderProfile.bankDetails.bankName
                } : null,
                // Include online status from RiderProfile
                isOnline: riderProfile?.status?.isOnline || false,
                onlineSince: riderProfile?.status?.onlineSince || null
            }
        });
    } catch (error) {
        console.error('getRiderStatus error:', error);
        next(error);
    }
};

// @desc    Register rider (simple - just basic info)
// @route   POST /api/rider/register
// @access  Public
exports.registerRider = async (req, res, next) => {
    try {
        const { name, phone, email, password } = req.body;

        // Validate required fields
        if (!name || !phone || !password) {
            return res.status(400).json({ success: false, error: 'Please provide name, phone and password' });
        }

        // Check if user exists
        const userExists = await User.findOne({ phone });
        if (userExists) {
            return res.status(400).json({ success: false, error: 'Phone number already registered' });
        }

        // Create user with rider role and pending status
        const user = await User.create({
            name,
            email: email || `rider_${phone.slice(-4)}_${Date.now()}@FoodTiger.com`,
            phone,
            password,
            role: 'rider',
            status: 'pending', // New riders start as pending
            riderInfo: {
                isOnline: false,
                currentLocation: {
                    type: 'Point',
                    coordinates: [0, 0] // Default to 0,0 until they go online
                }
            }
        });

        // Create empty rider profile
        await RiderProfile.create({
            userId: user._id,
            personalInfo: {
                fullName: name,
                phone: phone
            },
            applicationStatus: 'draft'
        });

        // Generate token
        const token = user.getSignedJwtToken();
        
        res.status(201).json({ 
            success: true, 
            token, 
            requiresProfileCompletion: true,
            redirectTo: '/rider/step2-documents',
            user: { 
                id: user._id, 
                name: user.name, 
                role: user.role,
                status: user.status
            } 
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Toggle online status & update location
// @route   POST /api/rider/status
// @access  Private/Rider
exports.toggleStatus = async (req, res, next) => {
    try {
        const { isOnline, lat, lng } = req.body;

        console.log(`🔄 Toggling rider status - User: ${req.user.id}, isOnline: ${isOnline}`);

        const user = await User.findById(req.user.id);
        if (!user || user.role !== 'rider') {
            return res.status(404).json({ success: false, error: 'Rider not found' });
        }

        // Update User model
        user.riderInfo.isOnline = isOnline;

        if (isOnline && lat && lng) {
            user.riderInfo.currentLocation = {
                type: 'Point',
                coordinates: [parseFloat(lng), parseFloat(lat)]
            };
        }

        await user.save();

        // Update RiderProfile with online status and timestamp
        const profileUpdate = {
            'status.isOnline': isOnline,
            'status.lastSeen': new Date()
        };

        if (isOnline) {
            // Set onlineSince when going online
            profileUpdate['status.onlineSince'] = new Date();
        } else {
            // Clear onlineSince when going offline
            profileUpdate['status.onlineSince'] = null;
        }

        if (lat && lng) {
            profileUpdate['location.coordinates'] = [parseFloat(lng), parseFloat(lat)];
            profileUpdate['location.lastUpdated'] = new Date();
        }

        const profile = await RiderProfile.findOneAndUpdate(
            { userId: req.user.id },
            { $set: profileUpdate },
            { new: true }
        );

        console.log(`✅ Status updated - isOnline: ${isOnline}, onlineSince: ${profile?.status?.onlineSince || 'N/A'}`);

        res.status(200).json({
            success: true,
            data: {
                isOnline: user.riderInfo.isOnline,
                onlineSince: profile?.status?.onlineSince || null,
                currentLocation: user.riderInfo.currentLocation
            }
        });
    } catch (error) {
        console.error('❌ Toggle status error:', error);
        next(error);
    }
};

// @desc    Get nearby available orders (ready_for_pickup or pending)
// @access  Private/Rider
exports.getAvailableOrders = async (req, res, next) => {
    try {
        const { lat, lng, radius = 15 } = req.query; // Radius in km, default 15km for city coverage

        console.log('=================================');
        console.log('📋 getAvailableOrders called');
        console.log(`🔍 Rider location: [${lat}, ${lng}]`);
        console.log(`📏 Search radius: ${radius}km`);

        if (!lat || !lng) {
            console.log('⚠️ No coordinates provided, returning empty array');
            return res.status(200).json({
                success: true,
                count: 0,
                data: []
            });
        }

        const riderLat = parseFloat(lat);
        const riderLng = parseFloat(lng);
        const radiusKm = parseFloat(radius);
        const radiusInMeters = radiusKm * 1000;

        // Use $geoWithin with $centerSphere (works in aggregation without $near restrictions)
        // $centerSphere takes radius in radians: km / 6378.1 (Earth radius in km)
        const radiusRadians = radiusKm / 6378.1;
        
        let orders = [];

        try {
            // Use aggregation with $geoWithin (works inside $match, no index required as first stage)
            orders = await Order.aggregate([
                // Match orders with correct status and no rider assigned
                {
                    $match: {
                        status: { $in: ['pending', 'accepted', 'preparing', 'ready_for_pickup'] },
                        rider: { $exists: false }
                    }
                },
                // Lookup restaurant to get location
                {
                    $lookup: {
                        from: 'restaurants',
                        localField: 'restaurant',
                        foreignField: '_id',
                        as: 'restaurantData'
                    }
                },
                // Unwind restaurant array
                {
                    $unwind: '$restaurantData'
                },
                // Filter by restaurant location within radius using $geoWithin
                {
                    $match: {
                        'restaurantData.location': {
                            $geoWithin: {
                                $centerSphere: [[riderLng, riderLat], radiusRadians]
                            }
                        }
                    }
                },
                // Lookup customer data
                {
                    $lookup: {
                        from: 'users',
                        localField: 'customer',
                        foreignField: '_id',
                        as: 'customerData'
                    }
                },
                {
                    $unwind: { path: '$customerData', preserveNullAndEmptyArrays: true }
                },
                // Project the fields we need
                {
                    $project: {
                        _id: 1,
                        status: 1,
                        totalAmount: 1,
                        deliveryAddress: 1,
                        createdAt: 1,
                        items: 1,
                        restaurant: {
                            _id: '$restaurantData._id',
                            name: '$restaurantData.name',
                            address: '$restaurantData.address',
                            phone: '$restaurantData.phoneNumber',
                            coverImage: '$restaurantData.coverImage',
                            deliveryFee: '$restaurantData.deliveryFee',
                            location: '$restaurantData.location'
                        },
                        customer: {
                            _id: '$customerData._id',
                            name: '$customerData.name',
                            phone: '$customerData.phone'
                        }
                    }
                },
                // Sort by newest first
                {
                    $sort: { createdAt: -1 }
                },
                // Limit results
                {
                    $limit: 20
                }
            ]);
            
            console.log(`✅ $geoWithin query returned ${orders.length} orders`);
        } catch (geoError) {
            // Fallback: If $geoWithin fails, use manual distance calculation
            console.log('⚠️ Geospatial query failed, using fallback method:', geoError.message);
            
            // Get all orders without rider and with correct status
            const allOrders = await Order.find({
                status: { $in: ['pending', 'accepted', 'preparing', 'ready_for_pickup'] },
                rider: { $exists: false }
            })
            .populate('restaurant', 'name address phoneNumber coverImage deliveryFee location')
            .populate('customer', 'name phone')
            .sort('-createdAt')
            .limit(50);
            
            console.log(`📊 Found ${allOrders.length} orders without rider, filtering by distance...`);
            
            // Filter by distance manually using Haversine formula
            orders = allOrders.filter(order => {
                if (!order.restaurant?.location?.coordinates) {
                    console.log(`⚠️ Restaurant ${order.restaurant?.name || 'Unknown'} has no location coordinates`);
                    return false;
                }
                const [orderLng, orderLat] = order.restaurant.location.coordinates;
                const distance = calculateDistance(riderLat, riderLng, orderLat, orderLng);
                console.log(`   📍 ${order.restaurant.name}: ${distance.toFixed(2)}km`);
                return distance <= radiusKm;
            }).map(order => ({
                _id: order._id,
                status: order.status,
                totalAmount: order.totalAmount,
                deliveryAddress: order.deliveryAddress,
                createdAt: order.createdAt,
                items: order.items,
                restaurant: {
                    _id: order.restaurant._id,
                    name: order.restaurant.name,
                    address: order.restaurant.address,
                    phone: order.restaurant.phoneNumber,
                    coverImage: order.restaurant.coverImage,
                    deliveryFee: order.restaurant.deliveryFee,
                    location: order.restaurant.location
                },
                customer: order.customer ? {
                    _id: order.customer._id,
                    name: order.customer.name,
                    phone: order.customer.phone
                } : null
            }));
            
            console.log(`✅ Fallback filtering found ${orders.length} orders within ${radiusKm}km`);
        }

        // Log each order with calculated distance
        console.log(`\n📦 Orders found within ${radius}km:`);
        orders.forEach((order, index) => {
            if (order.restaurant?.location?.coordinates) {
                const [orderLng, orderLat] = order.restaurant.location.coordinates;
                const distance = calculateDistance(riderLat, riderLng, orderLat, orderLng);
                console.log(`  ${index + 1}. Order ${order._id}`);
                console.log(`     Restaurant: ${order.restaurant.name}`);
                console.log(`     Location: [${orderLat.toFixed(4)}, ${orderLng.toFixed(4)}]`);
                console.log(`     Distance: ${distance.toFixed(2)}km`);
            }
        });

        console.log(`\n✅ Total: ${orders.length} orders within ${radius}km radius`);
        console.log('=================================');

        res.status(200).json({
            success: true,
            count: orders.length,
            data: orders
        });
    } catch (error) {
        console.error('❌ getAvailableOrders error:', error);
        // Return empty array instead of crashing
        res.status(200).json({
            success: true,
            count: 0,
            data: [],
            error: error.message
        });
    }
};

// @desc    Accept/Claim order
// @route   POST /api/rider/order/:id/accept
// @access  Private/Rider
exports.acceptOrder = async (req, res, next) => {
    try {
        const order = await Order.findById(req.params.id);

        if (!order) return res.status(404).json({ success: false, error: 'Order not found' });

        // Allow accepting orders that are pending, accepted, preparing, or ready_for_pickup
        const acceptableStatuses = ['pending', 'accepted', 'preparing', 'ready_for_pickup'];
        
        if (!acceptableStatuses.includes(order.status) || order.rider) {
            return res.status(400).json({ success: false, error: 'Order is no longer available' });
        }

        order.rider = req.user.id;
        order.status = 'rider_assigned';

        // Stamp statusHistory
        order.statusHistory.push({
            status: 'rider_assigned',
            timestamp: new Date(),
            note: `Rider ${req.user.name || 'Unknown'} assigned to order`
        });

        await order.save();

        const io = req.app.get('io');
        if (io) {
            // Notify customer
            io.to(`order_${order._id}`).emit('order_status_update', {
                orderId: order._id,
                status: 'rider_assigned',
                rider: { id: req.user.id, name: req.user.name }
            });
            
            // Notify customer personally
            if (order.customer) {
                io.to(`user_${order.customer}`).emit('rider_assigned', {
                    orderId: order._id,
                    rider: { _id: req.user.id, name: req.user.name }
                });
            }
            
            // Notify restaurant
            if (order.restaurant) {
                io.to(`restaurant_${order.restaurant}`).emit('rider_assigned', {
                    orderId: order._id,
                    rider: { _id: req.user.id, name: req.user.name }
                });
            }
        }

        await order.populate('restaurant', 'name location address phone');
        await order.populate('customer', 'name phone');
        await order.populate('rider', 'name phone');

        res.status(200).json({ success: true, data: order });
    } catch (error) {
        console.error('❌ Accept order error:', error);
        next(error);
    }
};

// @desc    Update order status explicitly (picked_up, delivered)
// @route   PUT /api/rider/order/:id/status
// @access  Private/Rider
exports.updateOrderStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        
        // Validate orderId
        if (!req.params.id) {
            return res.status(400).json({ success: false, error: 'Order ID is required' });
        }
        
        const order = await Order.findById(req.params.id)
            .populate('restaurant', 'name')
            .populate('customer', 'name phone');

        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        if (order.rider?.toString() !== req.user.id) {
            return res.status(403).json({ success: false, error: 'Not authorized for this order' });
        }

        // Rider can only set: picked_up (when picking up) or delivered (when completing)
        const validStatuses = ['picked_up', 'delivered'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ 
                success: false, 
                error: `Invalid rider status '${status}'. Rider can only set: ${validStatuses.join(', ')}` 
            });
        }

        // Validate status flow for rider
        const currentStatus = order.status;
        const validFlows = {
            'ready': ['picked_up'],           // Rider picks up from restaurant
            'picked_up': ['delivered'],       // Rider delivers to customer
            'on_the_way': ['delivered'],      // Alternative flow
        };

        if (!validFlows[currentStatus]?.includes(status)) {
            return res.status(400).json({ 
                success: false, 
                error: `Rider cannot change status from '${currentStatus}' to '${status}'. Order must be ready for pickup first.` 
            });
        }

        // Update order status
        order.status = status;
        
        if (status === 'delivered') {
            order.deliveredAt = Date.now();
        }

        const statusNotes = {
            'picked_up': 'Rider has picked up your order and is on the way!',
            'delivered': 'Your order has been delivered! Enjoy your meal.'
        };

        order.statusHistory.push({
            status,
            timestamp: new Date(),
            note: statusNotes[status]
        });

        await order.save();

        // Socket emission to all parties
        const io = req.app.get('io');
        if (io) {
            // Notify customer
            io.to(`order_${order._id}`).emit('order_status_update', {
                orderId: order._id,
                status,
                note: statusNotes[status]
            });
            
            // Notify customer directly
            if (order.customer?._id) {
                io.to(`user_${order.customer._id}`).emit('order_notification', {
                    type: 'status_update',
                    orderId: order._id,
                    status,
                    message: statusNotes[status]
                });
            }
            
            // Notify restaurant that rider picked up
            if (order.restaurant?._id) {
                io.to(`restaurant_${order.restaurant._id}`).emit('order_updated', {
                    orderId: order._id,
                    status,
                    message: status === 'picked_up' 
                        ? `Rider picked up order #${order._id.toString().slice(-6).toUpperCase()}`
                        : `Order #${order._id.toString().slice(-6).toUpperCase()} delivered`
                });
            }
        }

        res.status(200).json({ 
            success: true, 
            data: order,
            message: statusNotes[status]
        });
    } catch (error) {
        console.error('Rider update order status error:', error);
        next(error);
    }
};

// @desc    Get Rider earnings
// @route   GET /api/rider/earnings
// @access  Private/Rider
exports.getEarnings = async (req, res, next) => {
    try {
        // Calculate earnings based on delivered orders deliveryFee config
        // Usually riders take 100% of the delivery charge or a flat rate per km. We map to deliveryFee here.

        const deliveries = await Order.find({
            rider: req.user.id,
            status: 'delivered'
        }).sort('-deliveredAt');

        const totalEarned = deliveries.reduce((acc, order) => acc + (order.deliveryFee || 0), 0);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const todayDeliveries = deliveries.filter(d => new Date(d.deliveredAt) > today);
        const todayEarned = todayDeliveries.reduce((acc, order) => acc + (order.deliveryFee || 0), 0);

        res.status(200).json({
            success: true,
            data: {
                totalEarned,
                totalDeliveries: deliveries.length,
                todayEarned,
                todayDeliveries: todayDeliveries.length,
                history: deliveries.slice(0, 10) // Last 10
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Update rider profile (bank details, vehicle info)
// @route   PUT /api/rider/profile
// @access  Private/Rider
exports.updateRiderProfile = async (req, res, next) => {
    try {
        const { vehicleInfo, bankDetails, name, email } = req.body;
        const user = await User.findById(req.user.id);

        if (!user) return res.status(404).json({ success: false, error: 'User not found' });

        if (name) user.name = name;
        if (email) user.email = email;

        if (vehicleInfo) {
            if (vehicleInfo.type) user.riderInfo.vehicleType = vehicleInfo.type;
            if (vehicleInfo.plateNumber) user.riderInfo.vehicleNumber = vehicleInfo.plateNumber;
        }

        if (bankDetails) {
            user.riderInfo.bankDetails = {
                ...user.riderInfo.bankDetails,
                ...bankDetails
            };
        }

        await user.save();

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Reject an order
// @route   POST /api/rider/order/:id/reject
// @access  Private/Rider
exports.rejectOrder = async (req, res, next) => {
    try {
        const { reason } = req.body;
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        if (order.status !== 'ready_for_pickup') {
            return res.status(400).json({ success: false, error: 'Order is no longer available' });
        }

        // Store rejection in Redis for analytics (optional)
        await redis.lpush(`rider:${req.user.id}:rejections`, JSON.stringify({
            orderId: order._id,
            reason: reason || 'No reason provided',
            timestamp: Date.now()
        }));
        await redis.ltrim(`rider:${req.user.id}:rejections`, 0, 49); // Keep last 50

        res.status(200).json({
            success: true,
            message: 'Order rejected successfully'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get rider's active delivery
// @route   GET /api/rider/active-delivery
// @access  Private/Rider
exports.getActiveDelivery = async (req, res, next) => {
    try {
        const order = await Order.findOne({
            rider: req.user.id,
            status: { $in: ['picked_up', 'on_the_way'] }
        })
            .populate('restaurant', 'name phone address location coverImage')
            .populate('customer', 'name phone')
            .sort('-createdAt');

        if (!order) {
            return res.status(200).json({
                success: true,
                data: null,
                message: 'No active delivery'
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

// @desc    Get rider's delivery history
// @route   GET /api/rider/history
// @access  Private/Rider
exports.getDeliveryHistory = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const orders = await Order.find({
            rider: req.user.id,
            status: 'delivered'
        })
            .populate('restaurant', 'name logo')
            .sort('-deliveredAt')
            .skip(skip)
            .limit(limit);

        const total = await Order.countDocuments({
            rider: req.user.id,
            status: 'delivered'
        });

        res.status(200).json({
            success: true,
            data: orders,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Update rider location (called every 5 seconds)
// @route   POST /api/rider/location
// @access  Private/Rider
exports.updateLocation = async (req, res, next) => {
    try {
        const { lat, lng, heading, orderId } = req.body;

        if (!lat || !lng) {
            return res.status(400).json({ success: false, error: 'Latitude and longitude required' });
        }

        const riderId = req.user.id;

        // 1. Store in Redis for real-time proximity searches
        await redis.geoadd('riders:online', parseFloat(lng), parseFloat(lat), riderId.toString());

        // 2. Store rider status with heading and timestamp
        await redis.set(`rider:${riderId}:location`, JSON.stringify({
            lat: parseFloat(lat),
            lng: parseFloat(lng),
            heading: heading || 0,
            lastUpdate: Date.now()
        }));

        // 3. Update in MongoDB (for persistence)
        const user = await User.findById(riderId);
        if (user && user.riderInfo) {
            user.riderInfo.currentLocation = {
                lat: parseFloat(lat),
                lng: parseFloat(lng),
                heading: heading || 0
            };
            await user.save();
        }

        // 4. If rider has active order, broadcast to customer via socket
        if (orderId) {
            const io = req.app.get('io');
            if (io) {
                io.to(`order_${orderId}`).emit('rider_location_update', {
                    lat: parseFloat(lat),
                    lng: parseFloat(lng),
                    heading: heading || 0,
                    timestamp: Date.now()
                });
            }
        }

        res.status(200).json({
            success: true,
            message: 'Location updated'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Find nearest riders for order assignment
// @route   POST /api/rider/find-nearby
// @access  Private (Restaurant/System)
exports.findNearbyRiders = async (req, res, next) => {
    try {
        const { lat, lng, radius = 5 } = req.body; // radius in km

        // Use Redis GEORADIUS to find online riders within radius
        const riders = await redis.georadius(
            'riders:online',
            parseFloat(lng),
            parseFloat(lat),
            radius,
            'km',
            'WITHDIST',
            'WITHCOORD',
            'ASC',
            'COUNT', 10
        );

        // riders is array of [riderId, distance, [lng, lat]]
        const riderData = await Promise.all(
            riders.map(async ([riderId, distance, coords]) => {
                const user = await User.findById(riderId).select('name phone avatar riderInfo.rating riderInfo.totalDeliveries');
                if (!user) return null;

                // Check if rider has active order
                const activeOrder = await Order.findOne({
                    rider: riderId,
                    status: { $in: ['picked_up', 'on_the_way'] }
                });

                return {
                    id: riderId,
                    name: user.name,
                    phone: user.phone,
                    avatar: user.avatar,
                    rating: user.riderInfo?.rating || 5,
                    totalDeliveries: user.riderInfo?.totalDeliveries || 0,
                    distance: Math.round(distance * 100) / 100,
                    location: { lat: coords[1], lng: coords[0] },
                    isAvailable: !activeOrder
                };
            })
        );

        const availableRiders = riderData.filter(r => r && r.isAvailable);

        res.status(200).json({
            success: true,
            count: availableRiders.length,
            data: availableRiders
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Notify riders about new order (for automatic assignment)
// @route   POST /api/rider/notify-order
// @access  Private (System)
exports.notifyRidersForOrder = async (req, res, next) => {
    try {
        const { orderId, restaurantLat, restaurantLng, radius = 3 } = req.body;

        const order = await Order.findById(orderId)
            .populate('restaurant', 'name address location');

        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        // Find nearby online riders
        const riders = await redis.georadius(
            'riders:online',
            parseFloat(restaurantLng),
            parseFloat(restaurantLat),
            radius,
            'km',
            'WITHDIST',
            'ASC',
            'COUNT', 5
        );

        const io = req.app.get('io');
        if (io && riders.length > 0) {
            // Notify top 3 riders
            const topRiders = riders.slice(0, 3);

            topRiders.forEach(async ([riderId, distance]) => {
                // Check if rider is available
                const activeOrder = await Order.findOne({
                    rider: riderId,
                    status: { $in: ['picked_up', 'on_the_way'] }
                });

                if (!activeOrder) {
                    io.to(`user_${riderId}`).emit('new_order_available', {
                        orderId: order._id,
                        restaurant: order.restaurant.name,
                        pickup: order.restaurant.address,
                        dropoff: order.deliveryAddress.address,
                        distance: Math.round(distance * 100) / 100,
                        earnings: Math.round(order.deliveryFee * 0.8), // 80% to rider
                        expiresIn: 30 // seconds to accept
                    });
                }
            });

            // Store notification in Redis with 30 sec expiry
            await redis.setex(`order:${orderId}:notified`, 30, JSON.stringify(topRiders.map(r => r[0])));
        }

        res.status(200).json({
            success: true,
            notifiedCount: riders.length,
            message: 'Riders notified'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get rider stats
// @route   GET /api/rider/stats
// @access  Private/Rider
exports.getRiderStats = async (req, res, next) => {
    try {
        const riderId = req.user.id;

        // Get from Redis cache first
        const cachedStats = await redis.get(`rider:${riderId}:stats`);
        if (cachedStats) {
            return res.status(200).json({
                success: true,
                data: JSON.parse(cachedStats)
            });
        }

        // Calculate from DB
        const deliveredOrders = await Order.find({
            rider: riderId,
            status: 'delivered'
        });

        const totalDeliveries = deliveredOrders.length;
        const totalEarnings = deliveredOrders.reduce((acc, o) => acc + (o.deliveryFee * 0.8), 0);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const todayDeliveries = deliveredOrders.filter(o => new Date(o.deliveredAt) >= today);
        const todayEarnings = todayDeliveries.reduce((acc, o) => acc + (o.deliveryFee * 0.8), 0);

        // Active order count
        const activeOrders = await Order.countDocuments({
            rider: riderId,
            status: { $in: ['picked_up', 'on_the_way'] }
        });

        const stats = {
            totalDeliveries,
            totalEarnings: Math.round(totalEarnings),
            todayDeliveries: todayDeliveries.length,
            todayEarnings: Math.round(todayEarnings),
            activeOrders,
            rating: req.user.riderInfo?.rating || 5
        };

        // Cache for 5 minutes
        await redis.setex(`rider:${riderId}:stats`, 300, JSON.stringify(stats));

        res.status(200).json({
            success: true,
            data: stats
        });
    } catch (error) {
        next(error);
    }
};
