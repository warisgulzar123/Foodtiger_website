const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema({
    orderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order',
        required: true,
        unique: true
    },
    participants: [{
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        role: {
            type: String,
            enum: ['customer', 'rider', 'restaurant'],
            required: true
        }
    }],
    messages: [{
        senderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        senderRole: {
            type: String,
            enum: ['customer', 'rider', 'restaurant'],
            required: true
        },
        message: {
            type: String,
            required: true
        },
        type: {
            type: String,
            enum: ['text', 'image', 'location'],
            default: 'text'
        },
        mediaUrl: String,
        read: {
            type: Boolean,
            default: false
        },
        deliveredAt: Date,
        readAt: Date,
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],
    lastMessageAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Index for quick lookup
chatSchema.index({ orderId: 1 });
chatSchema.index({ 'participants.userId': 1 });

module.exports = mongoose.model('Chat', chatSchema);
