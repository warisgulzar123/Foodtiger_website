const mongoose = require('mongoose');

const customOptionSchema = new mongoose.Schema({
    name: { type: String, required: true }, // e.g. "Extra Cheese"
    price: { type: Number, required: true }, // e.g. 50
});

const customizationSchema = new mongoose.Schema({
    title: { type: String, required: true }, // e.g. "Choose your size"
    required: { type: Boolean, default: false },
    maxSelect: { type: Number, default: 1 }, // 1 means radio, >1 means checkboxes
    options: [customOptionSchema],
});

const menuItemSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Item name is required'],
        trim: true,
    },
    description: {
        type: String,
        required: [true, 'Description is required'],
    },
    price: {
        type: Number,
        required: [true, 'Price is required'],
    },
    discountPrice: {
        type: Number,
        default: 0,
    },
    image: {
        public_id: String,
        url: String,
    },
    isAvailable: {
        type: Boolean,
        default: true,
    },
    isPopular: {
        type: Boolean,
        default: false,
    },
    dietaryFlags: {
        isVeg: { type: Boolean, default: false },
        isVegan: { type: Boolean, default: false },
        isHalal: { type: Boolean, default: true },
        isGlutenFree: { type: Boolean, default: false },
    },
    customizations: [customizationSchema],
});

const menuCategorySchema = new mongoose.Schema(
    {
        restaurant: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Restaurant',
            required: true,
            index: true,
        },
        name: {
            type: String,
            required: [true, 'Category name is required'],
        },
        order: {
            type: Number,
            default: 0,
        },
        items: [menuItemSchema], // Embedded items per instructions
    },
    {
        timestamps: true,
    }
);

// Compound index
menuCategorySchema.index({ restaurant: 1, order: 1 });

module.exports = mongoose.model('MenuCategory', menuCategorySchema);
