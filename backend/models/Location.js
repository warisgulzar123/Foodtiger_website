const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema({
    riderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    orderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order',
        required: true
    },
    coordinates: {
        lat: { type: Number, required: true },
        lng: { type: Number, required: true }
    },
    accuracy: Number,
    speed: Number,
    heading: Number,
    timestamp: {
        type: Date,
        default: Date.now
    },
    estimatedArrival: Date
});

// Index for geospatial queries and performance
locationSchema.index({ orderId: 1, timestamp: -1 });
locationSchema.index({ riderId: 1, timestamp: -1 });

module.exports = mongoose.model('Location', locationSchema);
