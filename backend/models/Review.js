const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
    {
        restaurant: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Restaurant',
            required: true,
            index: true,
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        order: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Order',
            required: true,
        },
        rating: {
            type: Number,
            min: 1,
            max: 5,
            required: [true, 'Please add a rating between 1 and 5'],
        },
        comment: {
            type: String,
            required: [true, 'Please add a comment'],
        },
        photos: [
            {
                public_id: String,
                url: String,
            },
        ],
        restaurantReply: {
            comment: String,
            createdAt: Date,
        },
    },
    {
        timestamps: true,
    }
);

// Prevent user from submitting more than one review per order
reviewSchema.index({ order: 1, user: 1 }, { unique: true });

// Static method to get auth rating and update restaurant
reviewSchema.statics.getAverageRating = async function (restaurantId) {
    const obj = await this.aggregate([
        {
            $match: { restaurant: restaurantId },
        },
        {
            $group: {
                _id: '$restaurant',
                averageRating: { $avg: '$rating' },
                totalReviews: { $sum: 1 },
            },
        },
    ]);

    try {
        await this.model('Restaurant').findByIdAndUpdate(restaurantId, {
            averageRating: obj[0] ? Math.round(obj[0].averageRating * 10) / 10 : 0,
            totalReviews: obj[0] ? obj[0].totalReviews : 0,
        });
    } catch (err) {
        console.error(err);
    }
};

// Call getAverageRating after post/save
reviewSchema.post('save', function () {
    this.constructor.getAverageRating(this.restaurant);
});

// Call getAverageRating after post/remove
// Note: Mongoose 7 uses deleteOne instead of remove hook for Model.deleteOne
reviewSchema.post('deleteOne', { document: true, query: false }, function () {
    this.constructor.getAverageRating(this.restaurant);
});

module.exports = mongoose.model('Review', reviewSchema);
