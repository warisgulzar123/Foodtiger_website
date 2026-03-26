const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
    menuItem: { type: mongoose.Schema.Types.ObjectId, mongoose: true, ref: 'MenuCategory' }, // Since items are embedded, keeping a loose ref or just copying data
    name: { type: String, required: true },
    image: String,
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    customizations: [
        {
            title: String,
            options: [
                {
                    name: String,
                    price: Number,
                },
            ],
        },
    ],
    itemTotal: { type: Number, required: true },
    specialInstructions: String,
});

const orderSchema = new mongoose.Schema(
    {
        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        restaurant: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Restaurant',
            required: true,
            index: true,
        },
        rider: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
        },
        items: [orderItemSchema],
        deliveryAddress: {
            label: String,
            address: { type: String, required: true },
            city: String,
            lat: Number,
            lng: Number,
        },
        paymentMethod: {
            type: String,
            enum: ['cod', 'card', 'jazzcash'],
            required: true,
        },
        paymentStatus: {
            type: String,
            enum: ['pending', 'completed', 'failed', 'refunded'],
            default: 'pending',
        },
        transactionHistory: [
            {
                type: {
                    type: String, // e.g. 'charge', 'refund', 'webhook_event'
                },
                status: String,
                amount: Number,
                gatewayResponse: Object,
                timestamp: {
                    type: Date,
                    default: Date.now
                }
            }
        ],
        subtotal: { type: Number, required: true },
        deliveryFee: { type: Number, required: true },
        tax: { type: Number, default: 0 },
        discount: { type: Number, default: 0 },
        promoCode: String,
        totalAmount: { type: Number, required: true },
        distance: { type: Number, default: 0 }, // Distance in km
        eta: { type: Number, default: 0 }, // ETA in minutes
        isFirstOrder: { type: Boolean, default: false }, // For free delivery tracking
        status: {
            type: String,
            enum: [
                'pending',          // Customer placed order
                'accepted',         // Restaurant accepted
                'preparing',        // Food is being prepared
                'ready_for_pickup', // Food is ready, waiting for rider
                'rider_assigned',   // Rider assigned, heading to restaurant
                'rider_arrived',    // Rider arrived at restaurant
                'picked_up',        // Rider picked up
                'on_the_way',       // Rider is near customer
                'delivered',        // Customer received order
                'cancelled',        // Cancelled
            ],
            default: 'pending',
        },
        statusHistory: [
            {
                status: String,
                timestamp: { type: Date, default: Date.now },
                note: String
            }
        ],
        cancellationReason: String,
        estimatedDeliveryTime: Date,
        actualDeliveryTime: Date,
        deliveredAt: Date, // Added for convenience in analytics
        isReviewed: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
    }
);

// Indexes
orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ restaurant: 1, createdAt: -1 });
orderSchema.index({ status: 1 });

module.exports = mongoose.model('Order', orderSchema);
