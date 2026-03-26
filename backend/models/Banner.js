const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
        },
        subtitle: {
            type: String,
            trim: true,
        },
        image: {
            url: { type: String, required: true },
            publicId: String,
        },
        link: {
            type: String, // URL to redirect when clicked
            trim: true,
        },
        linkType: {
            type: String,
            enum: ['restaurant', 'promotion', 'external', 'none'],
            default: 'none',
        },
        linkedRestaurant: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Restaurant',
        },
        order: {
            type: Number,
            default: 0,
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        startDate: {
            type: Date,
            default: Date.now,
        },
        endDate: {
            type: Date,
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
        },
    },
    {
        timestamps: true,
    }
);

// Index for ordering
bannerSchema.index({ order: 1 });
bannerSchema.index({ isActive: 1 });

module.exports = mongoose.model('Banner', bannerSchema);
