const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
    {
        order: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Order',
            required: true,
        },
        sender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        receiver: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        message: {
            type: String,
            required: function () {
                return this.type === 'text';
            },
        },
        type: {
            type: String,
            enum: ['text', 'image', 'location'],
            default: 'text',
        },
        imageUrl: {
            type: String,
            required: function () {
                return this.type === 'image';
            },
        },
        // Location sharing support
        location: {
            lat: {
                type: Number,
                required: function () {
                    return this.type === 'location';
                },
            },
            lng: {
                type: Number,
                required: function () {
                    return this.type === 'location';
                },
            },
            address: String,
        },
        isRead: {
            type: Boolean,
            default: false,
        },
        readAt: Date,
        deliveredAt: Date,
    },
    {
        timestamps: true,
    }
);

// Index for faster fetching of chat history for an order
messageSchema.index({ order: 1, createdAt: 1 });
messageSchema.index({ receiver: 1, isRead: 1 });

module.exports = mongoose.model('Message', messageSchema);
