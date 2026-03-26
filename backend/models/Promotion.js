const mongoose = require('mongoose');

const promotionSchema = new mongoose.Schema(
    {
        code: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            trim: true,
        },
        title: {
            type: String,
            required: true,
        },
        description: String,
        type: {
            type: String,
            enum: ['percentage', 'fixed', 'free_delivery'],
            required: true,
        },
        value: {
            type: Number,
            required: function() {
                return this.type !== 'free_delivery';
            },
        },
        minOrderAmount: {
            type: Number,
            default: 0,
        },
        maxDiscount: {
            type: Number,
            // For percentage discounts, cap the max discount
        },
        usageLimit: {
            type: Number,
            default: null, // null means unlimited
        },
        usedCount: {
            type: Number,
            default: 0,
        },
        perUserLimit: {
            type: Number,
            default: 1,
        },
        validFrom: {
            type: Date,
            required: true,
        },
        validUntil: {
            type: Date,
            required: true,
        },
        applicableTo: {
            type: String,
            enum: ['all', 'new_users', 'specific_restaurants'],
            default: 'all',
        },
        restaurants: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Restaurant',
        }],
        isActive: {
            type: Boolean,
            default: true,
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

// Index for faster lookup
promotionSchema.index({ code: 1 });
promotionSchema.index({ isActive: 1, validFrom: 1, validUntil: 1 });

// Method to check if promotion is valid
promotionSchema.methods.isValid = function(userId, orderAmount, restaurantId) {
    const now = new Date();
    
    // Check if active
    if (!this.isActive) return { valid: false, reason: 'Promotion is not active' };
    
    // Check dates
    if (now < this.validFrom) return { valid: false, reason: 'Promotion not yet started' };
    if (now > this.validUntil) return { valid: false, reason: 'Promotion has expired' };
    
    // Check usage limit
    if (this.usageLimit && this.usedCount >= this.usageLimit) {
        return { valid: false, reason: 'Promotion usage limit reached' };
    }
    
    // Check minimum order
    if (orderAmount < this.minOrderAmount) {
        return { valid: false, reason: `Minimum order amount is Rs. ${this.minOrderAmount}` };
    }
    
    // Check restaurant applicability
    if (this.applicableTo === 'specific_restaurants' && restaurantId) {
        if (!this.restaurants.some(r => r.toString() === restaurantId.toString())) {
            return { valid: false, reason: 'Promotion not applicable to this restaurant' };
        }
    }
    
    return { valid: true };
};

// Calculate discount
promotionSchema.methods.calculateDiscount = function(orderAmount) {
    if (this.type === 'free_delivery') {
        return { discount: 0, freeDelivery: true };
    }
    
    let discount = 0;
    if (this.type === 'percentage') {
        discount = (orderAmount * this.value) / 100;
        if (this.maxDiscount) {
            discount = Math.min(discount, this.maxDiscount);
        }
    } else if (this.type === 'fixed') {
        discount = this.value;
    }
    
    // Don't exceed order amount
    discount = Math.min(discount, orderAmount);
    
    return { discount, freeDelivery: false };
};

module.exports = mongoose.model('Promotion', promotionSchema);
