const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Order = require('../models/Order');
const RiderProfile = require('../models/RiderProfile');
const Chat = require('../models/Chat');
const Location = require('../models/Location');
const redis = require('../config/redis');

// Karachi bounds
const KARACHI_BOUNDS = {
    north: 25.1,
    south: 24.7,
    east: 67.3,
    west: 66.8
};

// Export the initialization function
const initSocketServer = module.exports = (io) => {
    // Authentication middleware for socket
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth.token || 
                          socket.handshake.headers.cookie?.split('token=')[1]?.split(';')[0];

            if (!token) {
                return next(new Error('Authentication error: No token provided'));
            }

            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            const user = await User.findById(decoded.id).select('-password');

            if (!user) {
                return next(new Error('Authentication error: User not found'));
            }

            socket.user = user;
            next();
        } catch (error) {
            console.error('Socket auth error:', error.message);
            next(new Error('Authentication error'));
        }
    });

    io.on('connection', async (socket) => {
        const userId = socket.user._id.toString();
        const userRole = socket.user.role;

        console.log(`User connected: ${userId} (${userRole})`);

        // Join personal room for notifications
        socket.join(`user_${userId}`);

        // Join role-specific room
        socket.join(`role_${userRole}`);

        // Handle room joins
        socket.on('join_order_room', (orderId) => {
            socket.join(`order_${orderId}`);
            console.log(`User ${userId} joined order room: ${orderId}`);
        });

        socket.on('leave_order_room', (orderId) => {
            socket.leave(`order_${orderId}`);
        });

        socket.on('join_chat_room', (orderId) => {
            socket.join(`chat_${orderId}`);
        });

        socket.on('leave_chat_room', (orderId) => {
            socket.leave(`chat_${orderId}`);
        });

        // Restaurant room handlers
        socket.on('join_restaurant_room', (restaurantId) => {
            const roomId = restaurantId || socket.user?.restaurantId;
            if (roomId) {
                socket.join(`restaurant_${roomId}`);
                console.log(`🏪 Restaurant ${roomId} room joined by ${userId}`);
            }
        });

        socket.on('leave_restaurant_room', (restaurantId) => {
            const roomId = restaurantId || socket.user?.restaurantId;
            if (roomId) {
                socket.leave(`restaurant_${roomId}`);
            }
        });

        // Restaurant joins their restaurant room automatically
        if (userRole === 'restaurant' && socket.user.restaurantId) {
            socket.join(`restaurant_${socket.user.restaurantId}`);
        }

        // Rider location updates (every 5 seconds)
        socket.on('rider_location', async (data) => {
            try {
                const { orderId, lat, lng, heading, speed } = data;

                console.log(`📍 Rider location received from ${userId}: [${lat}, ${lng}]`);

                // Validate Karachi bounds
                if (lat < KARACHI_BOUNDS.south || lat > KARACHI_BOUNDS.north ||
                    lng < KARACHI_BOUNDS.west || lng > KARACHI_BOUNDS.east) {
                    console.log(`⚠️ Location out of Karachi bounds, ignoring`);
                    return; // Ignore out-of-bounds updates
                }

                const locationData = {
                    lat,
                    lng,
                    heading: heading || 0,
                    speed: speed || 0,
                    lastUpdate: Date.now()
                };

                // Store in Redis
                await redis.setex(
                    `rider:${userId}:location`,
                    30,
                    JSON.stringify(locationData)
                );

                // Mark rider as online and available
                await redis.setex(`rider:${userId}:online`, 60, 'true');
                console.log(`✅ Rider ${userId} marked as online in Redis`);

                await redis.geoadd(
                    'riders:locations',
                    lng,
                    lat,
                    userId
                );
                console.log(`✅ Rider ${userId} added to Redis GEO set at [${lng}, ${lat}]`);

                // If has active order, emit to order room
                if (orderId) {
                    await redis.setex(
                        `order:${orderId}:rider_location`,
                        30,
                        JSON.stringify(locationData)
                    );

                    // Emit to customer
                    io.to(`order_${orderId}`).emit('rider_location_update', {
                        orderId,
                        location: locationData,
                        timestamp: Date.now()
                    });

                    // Get order to find restaurant
                    const order = await Order.findById(orderId).select('restaurant');
                    if (order?.restaurant) {
                        io.to(`restaurant_${order.restaurant}`).emit('rider_location_update', {
                            orderId,
                            location: locationData
                        });
                    }

                    // Calculate and emit ETA
                    const orderDetails = await Order.findById(orderId)
                        .select('deliveryAddress status');
                    
                    if (orderDetails && orderDetails.status === 'on_the_way') {
                        const eta = calculateETA(lat, lng, 
                            orderDetails.deliveryAddress?.lat,
                            orderDetails.deliveryAddress?.lng);
                        
                        io.to(`order_${orderId}`).emit('eta_update', {
                            orderId,
                            eta
                        });
                    }
                }

                // Update MongoDB periodically (less frequent)
                await RiderProfile.findOneAndUpdate(
                    { userId },
                    {
                        $set: {
                            location: {
                                type: 'Point',
                                coordinates: [lng, lat],
                                lastUpdated: new Date()
                            }
                        }
                    }
                );
            } catch (error) {
                console.error('Rider location error:', error);
            }
        });

        // Rider goes online
        socket.on('rider_online', async (data) => {
            try {
                console.log(`🟢 rider_online event received from ${userId}:`, data);
                
                await redis.setex(`rider:${userId}:online`, 3600, 'true');
                await redis.setex(`rider:${userId}:available`, 3600, 'true');
                
                // Add to online riders set
                await redis.sadd('riders:online', userId);
                
                // If location provided, add to GEO set immediately
                if (data && data.lat && data.lng) {
                    await redis.geoadd('riders:locations', data.lng, data.lat, userId);
                    console.log(`✅ Rider ${userId} added to GEO set at [${data.lng}, ${data.lat}]`);
                }
                
                console.log(`🟢 Rider ${userId} is now online and available`);
                
                socket.emit('rider_status', { online: true, available: true });
            } catch (error) {
                console.error('Rider online error:', error);
            }
        });

        // Rider goes offline
        socket.on('rider_offline', async (data) => {
            try {
                console.log(`🔴 rider_offline event received from ${userId}:`, data);
                
                await redis.del(`rider:${userId}:online`);
                await redis.del(`rider:${userId}:available`);
                await redis.srem('riders:online', userId);
                await redis.zrem('riders:locations', userId);
                
                console.log(`🔴 Rider ${userId} is now offline`);
                
                socket.emit('rider_status', { online: false, available: false });
            } catch (error) {
                console.error('Rider offline error:', error);
            }
        });

        // Rider accepts order
        socket.on('rider_accept_order', async (data) => {
            try {
                if (!data || !data.orderId) {
                    return socket.emit('order_accept_failed', { 
                        reason: 'Invalid order data' 
                    });
                }

                const { orderId } = data;

                // Check if order is still available
                const order = await Order.findById(orderId);
                if (!order || order.rider) {
                    return socket.emit('order_accept_failed', { 
                        orderId, 
                        reason: 'Order already assigned' 
                    });
                }

                // Assign rider to order
                order.rider = userId;
                order.status = 'rider_assigned';
                order.statusHistory.push({
                    status: 'rider_assigned',
                    timestamp: new Date(),
                    note: `Assigned to rider ${socket.user?.name || 'Unknown'}`
                });
                await order.save();

                // Mark rider as busy
                await redis.setex(`rider:${userId}:available`, 3600, 'false');
                await redis.setex(`rider:${userId}:current_order`, 3600, orderId.toString());
                await redis.del(`rider:${userId}:pending_order`);

                // Clear pending order from other notified riders
                const notifiedRiders = await redis.get(`order:${orderId}:notified_riders`);
                if (notifiedRiders) {
                    try {
                        const riders = JSON.parse(notifiedRiders);
                        for (const riderId of riders) {
                            if (riderId !== userId) {
                                io.to(`user_${riderId}`).emit('order_cancelled', { orderId });
                                await redis.del(`rider:${riderId}:pending_order`);
                            }
                        }
                    } catch (parseErr) {
                        console.error('Error parsing notified riders:', parseErr);
                    }
                }
                await redis.del(`order:${orderId}:notified_riders`);

                // Notify customer
                const populatedOrder = await Order.findById(orderId)
                    .populate('rider', 'name phone avatar rating');
                
                io.to(`order_${orderId}`).emit('rider_assigned', {
                    orderId,
                    rider: populatedOrder?.rider || { _id: userId }
                });

                if (order.customer) {
                    io.to(`user_${order.customer}`).emit('order_notification', {
                        type: 'rider_assigned',
                        orderId,
                        rider: populatedOrder?.rider || { _id: userId }
                    });
                }

                // Notify restaurant
                if (order.restaurant) {
                    io.to(`restaurant_${order.restaurant}`).emit('rider_assigned', {
                        orderId,
                        rider: populatedOrder?.rider || { _id: userId }
                    });
                }

                // Confirm to rider
                socket.emit('order_accepted', { 
                    orderId, 
                    order: populatedOrder 
                });

                console.log(`✅ Rider ${userId} accepted order ${orderId}`);
            } catch (error) {
                console.error('Rider accept error:', error);
                socket.emit('order_accept_failed', { orderId: data?.orderId, reason: error.message });
            }
        });

        // Rider rejects order
        socket.on('rider_reject_order', async (data) => {
            try {
                if (!data || !data.orderId) {
                    return;
                }

                const { orderId, reason } = data;

                // Clear pending order for this rider
                await redis.del(`rider:${userId}:pending_order`);

                // Remove from notified list
                const notifiedRiders = await redis.get(`order:${orderId}:notified_riders`);
                if (notifiedRiders) {
                    try {
                        const riders = JSON.parse(notifiedRiders).filter(id => id !== userId);
                        await redis.setex(`order:${orderId}:notified_riders`, 30, JSON.stringify(riders));
                    } catch (parseErr) {
                        console.error('Error parsing notified riders:', parseErr);
                    }
                }

                // If no more riders notified, find new ones
                const remaining = notifiedRiders ? JSON.parse(notifiedRiders).length - 1 : 0;
                if (remaining === 0) {
                    const order = await Order.findById(orderId).populate('restaurant');
                    if (order && !order.rider) {
                        await notifyNearbyRiders(io, order);
                    }
                }

                console.log(`❌ Rider ${userId} rejected order ${orderId}: ${reason}`);
            } catch (error) {
                console.error('Rider reject error:', error);
            }
        });

        // Order status updates
        socket.on('order_status_update', async (data) => {
            try {
                if (!data || !data.orderId) {
                    return;
                }

                const { orderId, status, note } = data;

                // Verify permissions
                const order = await Order.findById(orderId);
                if (!order) return;

                const isRestaurant = userRole === 'restaurant' && 
                    order.restaurant?.toString() === socket.user?.restaurantId?.toString();
                const isRider = userRole === 'rider' && 
                    order.rider?.toString() === userId;
                const isAdmin = userRole === 'admin';

                if (!isRestaurant && !isRider && !isAdmin) return;

                // Update order
                order.status = status;
                order.statusHistory.push({
                    status,
                    timestamp: new Date(),
                    note
                });

                if (status === 'delivered') {
                    order.deliveredAt = new Date();
                }

                await order.save();

                // Emit to all parties
                io.to(`order_${orderId}`).emit('order_status_update', {
                    orderId,
                    status,
                    timestamp: new Date(),
                    note
                });

                // Notify customer
                io.to(`user_${order.customerId}`).emit('order_notification', {
                    type: 'status_update',
                    orderId,
                    status,
                    message: getStatusMessage(status)
                });

                // Notify restaurant
                io.to(`restaurant_${order.restaurantId}`).emit('order_notification', {
                    type: 'status_update',
                    orderId,
                    status
                });

                // Play sound for new orders at restaurant
                if (status === 'placed') {
                    io.to(`restaurant_${order.restaurantId}`).emit('new_order_sound', {
                        orderId,
                        playSound: true
                    });
                }

                // Play sound for customer on status change
                if (['confirmed', 'preparing', 'ready_for_pickup', 'picked_up', 'on_the_way', 'delivered'].includes(status)) {
                    io.to(`user_${order.customerId}`).emit('order_status_sound', {
                        status,
                        playSound: true
                    });
                }
            } catch (error) {
                console.error('Order status update error:', error);
            }
        });

        // New order notification to restaurant
        socket.on('new_order', async (data) => {
            const { orderId, restaurantId } = data;

            // Emit to restaurant room
            io.to(`restaurant_${restaurantId}`).emit('new_order', {
                orderId,
                playSound: true,
                timestamp: Date.now()
            });

            // Also emit to all admin sockets
            io.to('role_admin').emit('new_order', {
                orderId,
                restaurantId
            });
        });

        // Rider order request (for 30-second accept window)
        socket.on('new_order_request', async (data) => {
            const { orderId, riderId } = data;

            io.to(`user_${riderId}`).emit('new_order_request', {
                orderId,
                timestamp: Date.now(),
                expiresIn: 30
            });
        });

        // Rider accepts order
        socket.on('rider_accept_order', async (data) => {
            const { orderId } = data;

            // Notify customer
            const order = await Order.findById(orderId).populate('riderId', 'name phone');
            
            io.to(`order_${orderId}`).emit('rider_assigned', {
                orderId,
                rider: order.riderId
            });

            io.to(`user_${order.customerId}`).emit('order_notification', {
                type: 'rider_assigned',
                orderId,
                rider: order.riderId
            });
        });

        // Chat typing indicator
        socket.on('typing', (data) => {
            if (!data || !data.orderId) return;
            
            const { orderId, isTyping } = data;
            
            socket.to(`chat_${orderId}`).emit('typing', {
                orderId,
                userId,
                userName: socket.user?.name || 'User',
                isTyping
            });
        });

        // Messages read
        socket.on('messages_read', (data) => {
            if (!data || !data.orderId) return;
            
            const { orderId } = data;
            
            socket.to(`chat_${orderId}`).emit('messages_read', {
                orderId,
                readBy: userId,
                readAt: new Date()
            });
        });

        // ============ CHAT HANDLERS ============
        
        // Send chat message
        socket.on('send_message', async (data) => {
            try {
                if (!data || !data.orderId || !data.message) {
                    return socket.emit('error', { message: 'Order ID and message are required' });
                }

                const { orderId, message, type = 'text', mediaUrl } = data;

                // Verify user is part of the order
                const order = await Order.findById(orderId)
                    .select('customer rider restaurant');
                
                if (!order) {
                    return socket.emit('error', { message: 'Order not found' });
                }

                const isParticipant = 
                    order.customer?.toString() === userId ||
                    order.rider?.toString() === userId ||
                    order.restaurant?.toString() === userId;

                if (!isParticipant) {
                    return socket.emit('error', { message: 'Not authorized to chat on this order' });
                }

                // Find or create chat
                let chat = await Chat.findOne({ orderId });
                
                if (!chat) {
                    chat = new Chat({
                        orderId,
                        participants: [
                            { userId: order.customer, role: 'customer' }
                        ]
                    });
                    
                    if (order.rider) {
                        chat.participants.push({ userId: order.rider, role: 'rider' });
                    }
                }

                // Add message
                const newMessage = {
                    senderId: userId,
                    senderRole: userRole,
                    message,
                    type,
                    mediaUrl,
                    deliveredAt: new Date()
                };

                chat.messages.push(newMessage);
                chat.lastMessageAt = new Date();
                await chat.save();

                // Populate sender info
                const populatedMessage = {
                    ...newMessage.toObject ? newMessage.toObject() : newMessage,
                    senderName: socket.user?.name || 'User',
                    senderAvatar: socket.user?.avatar || null
                };

                // Emit to chat room
                io.to(`chat_${orderId}`).emit('new_message', populatedMessage);
                
                // Also emit to order room for notifications
                io.to(`order_${orderId}`).emit('chat_notification', {
                    orderId,
                    message: populatedMessage
                });

                console.log(`💬 Chat message in order ${orderId}: ${message.substring(0, 30)}...`);
            } catch (error) {
                console.error('Chat message error:', error);
                socket.emit('error', { message: 'Failed to send message' });
            }
        });

        // Get chat history
        socket.on('get_chat_history', async (data) => {
            try {
                if (!data || !data.orderId) {
                    return socket.emit('error', { message: 'Order ID is required' });
                }

                const { orderId } = data;

                const chat = await Chat.findOne({ orderId })
                    .populate('messages.senderId', 'name avatar');

                if (chat) {
                    socket.emit('chat_history', {
                        orderId,
                        messages: chat.messages || [],
                        participants: chat.participants || []
                    });
                } else {
                    socket.emit('chat_history', {
                        orderId,
                        messages: [],
                        participants: []
                    });
                }
            } catch (error) {
                console.error('Get chat history error:', error);
            }
        });

        // ============ LOCATION TRACKING HANDLERS ============
        
        // Get rider location for an order
        socket.on('get_rider_location', async (data) => {
            try {
                const { orderId } = data;

                // Try Redis first
                const cachedLocation = await redis.get(`order:${orderId}:rider_location`);
                
                if (cachedLocation) {
                    socket.emit('rider_location_update', {
                        orderId,
                        location: JSON.parse(cachedLocation),
                        timestamp: Date.now()
                    });
                } else {
                    // Fallback to database
                    const latestLocation = await Location.findOne({ orderId })
                        .sort({ timestamp: -1 })
                        .limit(1);

                    if (latestLocation) {
                        socket.emit('rider_location_update', {
                            orderId,
                            location: {
                                lat: latestLocation.coordinates.lat,
                                lng: latestLocation.coordinates.lng,
                                heading: latestLocation.heading,
                                speed: latestLocation.speed
                            },
                            timestamp: latestLocation.timestamp
                        });
                    }
                }
            } catch (error) {
                console.error('Get rider location error:', error);
            }
        });

        // ============ CALL HANDLERS ============
        
        // Initiate call (WebRTC signaling)
        socket.on('initiate_call', async (data) => {
            try {
                const { orderId, offer } = data;

                const order = await Order.findById(orderId)
                    .select('customerId riderId')
                    .populate('customerId', 'name phone')
                    .populate('riderId', 'name phone');

                if (!order) {
                    return socket.emit('error', { message: 'Order not found' });
                }

                // Determine recipient
                const recipientId = userId === order.customerId._id.toString()
                    ? order.riderId?._id?.toString()
                    : order.customerId._id.toString();

                if (!recipientId) {
                    return socket.emit('error', { message: 'No rider assigned yet' });
                }

                // Emit call offer to recipient
                io.to(`user_${recipientId}`).emit('incoming_call', {
                    orderId,
                    callerId: userId,
                    callerName: socket.user.name,
                    callerRole: userRole,
                    offer,
                    timestamp: Date.now()
                });

                console.log(`📞 Call initiated from ${userId} to ${recipientId} for order ${orderId}`);
            } catch (error) {
                console.error('Initiate call error:', error);
            }
        });

        // Answer call
        socket.on('answer_call', (data) => {
            const { orderId, answer, callerId } = data;

            io.to(`user_${callerId}`).emit('call_answered', {
                orderId,
                answer,
                answeredBy: userId,
                timestamp: Date.now()
            });
        });

        // ICE candidate
        socket.on('ice_candidate', (data) => {
            const { orderId, candidate, targetUserId } = data;

            io.to(`user_${targetUserId}`).emit('ice_candidate', {
                orderId,
                candidate,
                fromUserId: userId
            });
        });

        // End call
        socket.on('end_call', (data) => {
            const { orderId, targetUserId } = data;

            io.to(`user_${targetUserId}`).emit('call_ended', {
                orderId,
                endedBy: userId,
                timestamp: Date.now()
            });
        });

        // ============ DISCONNECT HANDLER ============
        socket.on('disconnect', async () => {
            console.log(`User disconnected: ${userId}`);

            // If rider, update last seen
            if (userRole === 'rider') {
                await RiderProfile.findOneAndUpdate(
                    { userId },
                    { $set: { 'status.lastSeen': new Date() } }
                );
            }
        });

        // Error handling
        socket.on('error', (error) => {
            console.error(`Socket error for user ${userId}:`, error);
        });

        // ============ MENU MANAGEMENT HANDLERS ============

        // Restaurant joins their menu room for real-time updates
        if (userRole === 'restaurant' && socket.user.restaurantId) {
            socket.join(`menu_${socket.user.restaurantId}`);
            console.log(`🍽️ Restaurant ${socket.user.restaurantId} joined menu room`);
        }

        // Menu item updated (stock toggle, edit, delete)
        socket.on('menu_item_updated', (data) => {
            const { restaurantId, categoryId, itemId, updateType, item } = data;
            
            // Emit to all restaurant staff viewing the menu
            io.to(`menu_${restaurantId}`).emit('menu_item_updated', {
                categoryId,
                itemId,
                updateType, // 'stock_toggle', 'edit', 'delete'
                item,
                timestamp: Date.now()
            });
            
            console.log(`🍽️ Menu item ${itemId} updated in restaurant ${restaurantId}`);
        });

        // Menu category updated
        socket.on('menu_category_updated', (data) => {
            const { restaurantId, categoryId, updateType, category } = data;
            
            io.to(`menu_${restaurantId}`).emit('menu_category_updated', {
                categoryId,
                updateType, // 'create', 'edit', 'delete'
                category,
                timestamp: Date.now()
            });
            
            console.log(`🍽️ Menu category ${categoryId} updated in restaurant ${restaurantId}`);
        });
    });

    return io;
};

// Helper: Calculate ETA
function calculateETA(originLat, originLng, destLat, destLng) {
    if (!destLat || !destLng) return null;

    const distance = calculateHaversineDistance(originLat, originLng, destLat, destLng);
    const avgSpeedKmh = 20; // Karachi traffic average
    const durationMinutes = (distance / avgSpeedKmh) * 60;

    return {
        distance: Math.round(distance * 1000),
        duration: Math.round(durationMinutes),
        arrivalTime: new Date(Date.now() + durationMinutes * 60000)
    };
}

// Helper: Haversine distance
function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function toRad(deg) {
    return deg * (Math.PI / 180);
}

// Helper: Get status message
function getStatusMessage(status) {
    const messages = {
        placed: 'Your order has been placed',
        confirmed: 'Restaurant confirmed your order',
        preparing: 'Your order is being prepared',
        ready_for_pickup: 'Your order is ready for pickup',
        picked_up: 'Rider has picked up your order',
        on_the_way: 'Your order is on the way',
        delivered: 'Your order has been delivered',
        cancelled: 'Your order has been cancelled'
    };
    return messages[status] || 'Order status updated';
}

// Helper: Find nearby riders using Redis GEO
async function findNearbyRiders(lat, lng, radiusKm = 5) {
    try {
        console.log(`🔍 findNearbyRiders: Searching at [${lat}, ${lng}] within ${radiusKm}km`);
        
        // Get riders within radius from Redis GEO set
        const nearbyRiders = await redis.georadius(
            'riders:locations',
            lng,
            lat,
            radiusKm,
            'km',
            'WITHDIST',
            'WITHCOORD',
            'ASC'
        );

        console.log(`📊 Redis GEORADIUS returned ${nearbyRiders.length} riders`);
        
        const results = [];
        
        for (const [riderId, distance, coords] of nearbyRiders) {
            console.log(`👤 Checking rider ${riderId} at ${distance}km`);
            
            // Check if rider is online and available
            const isOnline = await redis.get(`rider:${riderId}:online`);
            const isAvailable = await redis.get(`rider:${riderId}:available`);
            const currentOrder = await redis.get(`rider:${riderId}:current_order`);
            
            console.log(`   - Online: ${isOnline}, Available: ${isAvailable}, HasOrder: ${!!currentOrder}`);

            if (isOnline && isAvailable !== 'false' && !currentOrder) {
                // Get rider profile for more details
                const riderProfile = await RiderProfile.findOne({ userId: riderId })
                    .select('rating totalDeliveries vehicleType');
                
                results.push({
                    riderId,
                    distance: Math.round(distance * 1000), // Convert to meters
                    coords: { lat: coords[1], lng: coords[0] },
                    rating: riderProfile?.rating || 0,
                    totalDeliveries: riderProfile?.totalDeliveries || 0,
                    vehicleType: riderProfile?.vehicleType || 'bike'
                });
                
                console.log(`   ✅ Rider ${riderId} is available!`);
            } else {
                console.log(`   ❌ Rider ${riderId} is not available`);
            }
        }

        console.log(`✅ Found ${results.length} available riders`);
        return results;
    } catch (error) {
        console.error('❌ Find nearby riders error:', error);
        return [];
    }
}

// Helper: Notify nearby riders of new order
async function notifyNearbyRiders(io, order) {
    try {
        const { _id: orderId, restaurant, deliveryAddress, total, paymentMethod } = order;
        
        console.log('🔔 notifyNearbyRiders called for order:', orderId);
        console.log('📍 Restaurant data:', JSON.stringify(restaurant, null, 2));
        console.log('📍 Delivery address:', JSON.stringify(deliveryAddress, null, 2));
        
        // Get restaurant location
        const restaurantLat = restaurant?.location?.coordinates?.[1];
        const restaurantLng = restaurant?.location?.coordinates?.[0];
        
        console.log('📍 Restaurant coordinates:', { lat: restaurantLat, lng: restaurantLng });
        
        if (!restaurantLat || !restaurantLng) {
            console.log('❌ No restaurant coordinates found for order:', orderId);
            return 0;
        }

        // Find nearby riders within 15km (expanded for better coverage)
        console.log(`🔍 Searching for riders within 15km of [${restaurantLat}, ${restaurantLng}]`);
        const nearbyRiders = await findNearbyRiders(restaurantLat, restaurantLng, 15);
        console.log(`✅ Found ${nearbyRiders.length} nearby riders within 15km`);

        if (nearbyRiders.length === 0) {
            console.log('⚠️ No nearby riders within 15km, expanding to 25km');
            // Try expanding radius to 25km for remote areas
            const expandedRiders = await findNearbyRiders(restaurantLat, restaurantLng, 25);
            console.log(`✅ Found ${expandedRiders.length} nearby riders within 25km`);
            if (expandedRiders.length === 0) {
                console.log('❌ No riders available within 25km for order:', orderId);
                return 0;
            }
            nearbyRiders.push(...expandedRiders);
        }

        // Calculate earnings for rider (delivery fee + tip)
        const deliveryFee = order.deliveryFee || 50;
        const earnings = deliveryFee;

        // Prepare order notification data
        const orderNotification = {
            orderId,
            orderCode: order.orderCode || orderId.toString().slice(-6).toUpperCase(),
            restaurant: {
                name: restaurant?.name || 'Restaurant',
                address: typeof restaurant?.address === 'string' ? restaurant.address : (restaurant?.address?.address || ''),
                phone: restaurant?.phoneNumber || '',
                location: { lat: restaurantLat, lng: restaurantLng }
            },
            deliveryAddress: {
                address: deliveryAddress?.address || '',
                lat: deliveryAddress?.lat,
                lng: deliveryAddress?.lng,
                label: deliveryAddress?.label || ''
            },
            distance: nearbyRiders[0]?.distance || 0,
            earnings,
            paymentMethod,
            total,
            items: order.items?.length || 0,
            expiresIn: 30, // 30 second accept window
            timestamp: Date.now()
        };

        // Notify top 5 nearest riders
        const ridersToNotify = nearbyRiders.slice(0, 5);
        
        console.log(`📤 Notifying ${ridersToNotify.length} riders about order ${orderId}`);
        
        for (const rider of ridersToNotify) {
            // Store pending order for this rider with 30s expiry
            await redis.setex(
                `rider:${rider.riderId}:pending_order`,
                30,
                JSON.stringify(orderNotification)
            );

            // Emit to rider's personal room
            io.to(`user_${rider.riderId}`).emit('new_order_request', orderNotification);
            
            console.log(`📢 Notified rider ${rider.riderId} about order ${orderId} (${rider.distance}m away)`);
        }

        // Store list of notified riders for this order
        await redis.setex(
            `order:${orderId}:notified_riders`,
            30,
            JSON.stringify(ridersToNotify.map(r => r.riderId))
        );

        console.log(`✅ Successfully notified ${ridersToNotify.length} riders for order ${orderId}`);
        return ridersToNotify.length;
    } catch (error) {
        console.error('❌ Notify nearby riders error:', error);
        return 0;
    }
}

// Export the notify function for use in order controller
initSocketServer.notifyNearbyRiders = notifyNearbyRiders;
initSocketServer.findNearbyRiders = findNearbyRiders;

module.exports = initSocketServer;
