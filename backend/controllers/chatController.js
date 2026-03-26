const mongoose = require('mongoose');
const Message = require('../models/Message');
const Order = require('../models/Order');
const User = require('../models/User');
const ErrorResponse = require('../utils/ErrorResponse');
const asyncHandler = require('../middleware/asyncHandler');
const redis = require('../config/redis');
const admin = require('../config/firebase');

// @desc    Get chat history for an order
// @route   GET /api/chat/:orderId
// @access  Private
exports.getChatHistory = asyncHandler(async (req, res, next) => {
    const order = await Order.findById(req.params.orderId);

    if (!order) {
        return next(new ErrorResponse('Order not found', 404));
    }

    // Check if user is part of the order (customer, rider, or restaurant)
    // Order model uses: customer, restaurant, rider (not customerId, restaurantId, riderId)
    const isCustomer = order.customer?.toString() === req.user._id.toString();
    const isRider = order.rider && order.rider.toString() === req.user._id.toString();
    
    // For restaurant: check if user's restaurantId matches order's restaurant
    const isRestaurant = req.user.role === 'restaurant' && 
        order.restaurant?.toString() === req.user.restaurantId?.toString();

    if (!isCustomer && !isRider && !isRestaurant && req.user.role !== 'admin') {
        console.log('Chat access denied:', {
            userId: req.user._id,
            userRole: req.user.role,
            orderCustomer: order.customer,
            orderRider: order.rider,
            orderRestaurant: order.restaurant,
            userRestaurantId: req.user.restaurantId
        });
        return next(new ErrorResponse('Not authorized to view this chat', 403));
    }

    const messages = await Message.find({ order: req.params.orderId })
        .sort({ createdAt: 1 })
        .populate('sender', 'name avatar role')
        .populate('receiver', 'name avatar role');

    // Mark messages as read when fetching
    await Message.updateMany(
        {
            order: req.params.orderId,
            receiver: req.user._id,
            isRead: false
        },
        { $set: { isRead: true, readAt: new Date() } }
    );

    res.status(200).json({
        success: true,
        data: messages,
    });
});

// @desc    Send a message
// @route   POST /api/chat/:orderId/message
// @access  Private
exports.sendMessage = asyncHandler(async (req, res, next) => {
    const { receiverId, message, type, imageUrl, location } = req.body;
    const orderId = req.params.orderId;

    const order = await Order.findById(orderId);
    if (!order) {
        return next(new ErrorResponse('Order not found', 404));
    }

    // Verify sender is part of order - Order model uses: customer, restaurant, rider
    const isCustomer = order.customer?.toString() === req.user._id.toString();
    const isRider = order.rider && order.rider.toString() === req.user._id.toString();
    const isRestaurant = req.user.role === 'restaurant' && 
        order.restaurant?.toString() === req.user.restaurantId?.toString();

    if (!isCustomer && !isRider && !isRestaurant && req.user.role !== 'admin') {
        return next(new ErrorResponse('Not authorized', 403));
    }

    // Create message
    const newMessage = await Message.create({
        order: orderId,
        sender: req.user._id,
        receiver: receiverId,
        message: message || '',
        type: type || 'text',
        imageUrl: imageUrl || null,
        location: location || null,
        deliveredAt: new Date()
    });

    await newMessage.populate('sender', 'name avatar role');
    await newMessage.populate('receiver', 'name avatar role');

    // Emit via socket
    const io = req.app.get('io');
    if (io) {
        io.to(`chat_${orderId}`).emit('new_message', newMessage);
        
        // Also emit to receiver's personal room for notifications
        io.to(`user_${receiverId}`).emit('chat_notification', {
            orderId,
            message: newMessage,
            senderName: newMessage.sender.name
        });
    }

    // Store unread count in Redis
    await redis.hincrby(`chat:${orderId}:unread`, receiverId, 1);

    // Send push notification if user is offline
    const receiverUser = await User.findById(receiverId);
    if (receiverUser?.fcmToken && !isUserOnline(io, receiverId)) {
        await sendPushNotification(receiverUser.fcmToken, {
            title: `New message from ${newMessage.sender.name}`,
            body: type === 'image' ? '📷 Photo' : message?.substring(0, 100),
            data: {
                type: 'chat',
                orderId,
                senderId: req.user._id.toString()
            }
        });
    }

    res.status(201).json({
        success: true,
        data: newMessage
    });
});

// @desc    Mark messages as read
// @route   PUT /api/chat/:orderId/read
// @access  Private
exports.markAsRead = asyncHandler(async (req, res, next) => {
    try {
        const orderId = req.params.orderId;
        const userId = req.user._id;

        console.log(`📝 Marking messages as read for order: ${orderId}, user: ${userId}`);

        // Update messages in Message collection
        const updateResult = await Message.updateMany(
            {
                order: orderId,
                receiver: userId,
                isRead: false,
            },
            {
                $set: { isRead: true, readAt: new Date() },
            }
        );

        console.log(`✅ Updated ${updateResult.modifiedCount} messages as read`);

        // Clear unread count in Redis (with error handling)
        try {
            await redis.hset(`chat:${orderId}:unread`, userId.toString(), 0);
        } catch (redisError) {
            console.warn('⚠️ Redis error (non-critical):', redisError.message);
        }

        // Notify sender that messages were read
        try {
            const io = req.app.get('io');
            if (io) {
                io.to(`chat_${orderId}`).emit('messages_read', {
                    orderId,
                    readBy: userId.toString(),
                    readAt: new Date()
                });
            }
        } catch (socketError) {
            console.warn('⚠️ Socket error (non-critical):', socketError.message);
        }

        res.status(200).json({
            success: true,
            message: 'Messages marked as read',
            modifiedCount: updateResult.modifiedCount
        });
    } catch (error) {
        console.error('❌ markAsRead error:', error);
        // Return success anyway to not block the UI
        res.status(200).json({
            success: true,
            message: 'Operation completed with warnings',
            error: error.message
        });
    }
});

// @desc    Send typing indicator
// @route   POST /api/chat/:orderId/typing
// @access  Private
exports.sendTypingIndicator = asyncHandler(async (req, res, next) => {
    const { isTyping } = req.body;
    const orderId = req.params.orderId;
    const userId = req.user._id;

    const io = req.app.get('io');
    if (io) {
        io.to(`chat_${orderId}`).emit('typing', {
            orderId,
            userId: userId.toString(),
            userName: req.user.name,
            isTyping
        });
    }

    res.status(200).json({ success: true });
});

// @desc    Get unread message count for user
// @route   GET /api/chat/unread-count
// @access  Private
exports.getUnreadCount = asyncHandler(async (req, res, next) => {
    const userId = req.user._id;

    // Get from DB for accuracy
    const unreadCount = await Message.countDocuments({
        receiver: userId,
        isRead: false
    });

    // Get unread by order
    const unreadByOrder = await Message.aggregate([
        { $match: { receiver: mongoose.Types.ObjectId(userId), isRead: false } },
        { $group: { _id: '$order', count: { $sum: 1 } } },
        { $lookup: { from: 'orders', localField: '_id', foreignField: '_id', as: 'orderDetails' } },
        { $unwind: { path: '$orderDetails', preserveNullAndEmptyArrays: true } },
        { 
            $project: { 
                orderId: '$_id', 
                count: 1,
                orderCode: '$orderDetails.orderCode'
            } 
        }
    ]);

    res.status(200).json({
        success: true,
        data: {
            total: unreadCount,
            byOrder: unreadByOrder
        }
    });
});

// @desc    Get chat participants for an order
// @route   GET /api/chat/:orderId/participants
// @access  Private
exports.getChatParticipants = asyncHandler(async (req, res, next) => {
    const order = await Order.findById(req.params.orderId)
        .populate('customer', 'name phone avatar')
        .populate('rider', 'name phone avatar')
        .populate('restaurant', 'name phoneNumber logo');

    if (!order) {
        return next(new ErrorResponse('Order not found', 404));
    }

    const participants = [];

    // Customer
    if (order.customer) {
        participants.push({
            id: order.customer._id,
            name: order.customer.name,
            phone: order.customer.phone,
            avatar: order.customer.avatar,
            role: 'customer'
        });
    }

    // Rider
    if (order.rider) {
        participants.push({
            id: order.rider._id,
            name: order.rider.name,
            phone: order.rider.phone,
            avatar: order.rider.avatar,
            role: 'rider'
        });
    }

    // Restaurant
    if (order.restaurant) {
        // Get restaurant owner user
        const restaurantOwner = await User.findOne({ 
            role: 'restaurant',
            restaurantId: order.restaurant._id
        });
        
        participants.push({
            id: restaurantOwner?._id || order.restaurant._id,
            name: order.restaurant.name,
            phone: order.restaurant.phoneNumber,
            avatar: order.restaurant.logo?.url,
            role: 'restaurant'
        });
    }

    res.status(200).json({
        success: true,
        data: participants
    });
});

// @desc    Upload image for chat
// @route   POST /api/chat/:orderId/upload-image
// @access  Private
exports.uploadImage = asyncHandler(async (req, res, next) => {
    if (!req.file) {
        return next(new ErrorResponse('Please upload an image', 400));
    }

    // Image is uploaded to Cloudinary via upload middleware
    res.status(200).json({
        success: true,
        data: {
            url: req.file.path,
            public_id: req.file.filename
        }
    });
});

// Helper: Check if user is online
function isUserOnline(io, userId) {
    if (!io) return false;
    const room = io.sockets.adapter.rooms.get(`user_${userId}`);
    return room && room.size > 0;
}

// Helper: Send push notification
async function sendPushNotification(token, payload) {
    try {
        await admin.messaging().send({
            token,
            notification: {
                title: payload.title,
                body: payload.body
            },
            data: payload.data || {},
            android: {
                priority: 'high',
                notification: {
                    sound: 'default'
                }
            },
            apns: {
                payload: {
                    aps: {
                        sound: 'default'
                    }
                }
            }
        });
    } catch (error) {
        console.error('Push notification error:', error.message);
    }
}

// Logic for saving message (to be used by socket handler)
exports.saveMessage = async (data) => {
    try {
        const message = await Message.create({
            order: data.order,
            sender: data.sender,
            receiver: data.receiver,
            message: data.message || '',
            type: data.type || 'text',
            imageUrl: data.imageUrl || null,
            location: data.location || null,
            deliveredAt: new Date()
        });
        return await message.populate('sender', 'name avatar role');
    } catch (err) {
        console.error('Error saving message:', err);
        return null;
    }
};
