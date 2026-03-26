const mongoose = require('mongoose');

const ChoiceGroupSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    type: {
        type: String,
        enum: ['single', 'multiple'],
        default: 'single'
    },
    required: {
        type: Boolean,
        default: false
    },
    min: {
        type: Number,
        default: 0
    },
    max: {
        type: Number,
        default: 1
    },
    options: [{
        name: {
            type: String,
            required: true
        },
        price: {
            type: Number,
            default: 0
        },
        isDefault: {
            type: Boolean,
            default: false
        },
        isAvailable: {
            type: Boolean,
            default: true
        }
    }]
});

const MenuItemSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    image: {
        url: String,
        publicId: String
    },
    isPopular: {
        type: Boolean,
        default: false
    },
    isAvailable: {
        type: Boolean,
        default: true
    },
    preparationTime: {
        type: Number,
        default: 15 // minutes
    },
    dietary: [{
        type: String,
        enum: ['vegetarian', 'vegan', 'gluten-free', 'halal', 'spicy', 'nut-free', 'dairy-free']
    }],
    choiceGroups: [ChoiceGroupSchema],
    stock: {
        type: Number,
        default: null // null = unlimited
    },
    soldCount: {
        type: Number,
        default: 0
    },
    order: {
        type: Number,
        default: 0
    }
}, { timestamps: true });

const MenuCategorySchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: String,
    image: {
        url: String,
        publicId: String
    },
    items: [MenuItemSchema],
    order: {
        type: Number,
        default: 0
    },
    isAvailable: {
        type: Boolean,
        default: true
    }
}, { timestamps: true });

const MenuSchema = new mongoose.Schema({
    restaurantId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Restaurant',
        required: true,
        unique: true
    },
    categories: [MenuCategorySchema],
    menuStrength: {
        score: {
            type: Number,
            default: 0
        },
        tips: [String],
        lastCalculated: Date
    }
}, { timestamps: true });

// Indexes
MenuSchema.index({ restaurantId: 1 });
MenuSchema.index({ 'categories.items.name': 'text' });

// Calculate menu strength score
MenuSchema.methods.calculateMenuStrength = function() {
    let score = 0;
    const tips = [];
    let totalItems = 0;
    let itemsWithImages = 0;
    let itemsWithDescriptions = 0;
    let itemsWithChoiceGroups = 0;

    this.categories.forEach(category => {
        category.items.forEach(item => {
            totalItems++;
            if (item.image?.url) itemsWithImages++;
            if (item.description) itemsWithDescriptions++;
            if (item.choiceGroups?.length > 0) itemsWithChoiceGroups++;
        });
    });

    // Base score for having items
    score += Math.min(totalItems * 2, 40);

    // Images score
    const imageRatio = totalItems > 0 ? itemsWithImages / totalItems : 0;
    score += Math.round(imageRatio * 20);

    // Descriptions score
    const descRatio = totalItems > 0 ? itemsWithDescriptions / totalItems : 0;
    score += Math.round(descRatio * 15);

    // Choice groups score (customizations)
    const choiceRatio = totalItems > 0 ? itemsWithChoiceGroups / totalItems : 0;
    score += Math.round(choiceRatio * 15);

    // Categories score
    score += Math.min(this.categories.length * 5, 10);

    // Generate tips
    if (totalItems === 0) {
        tips.push('Add menu items to get started');
    } else {
        if (itemsWithImages < totalItems) {
            const missing = totalItems - itemsWithImages;
            tips.push(`Add photos to ${missing} item${missing > 1 ? 's' : ''} to increase visibility`);
        }
        if (itemsWithDescriptions < totalItems) {
            const missing = totalItems - itemsWithDescriptions;
            tips.push(`Add descriptions to ${missing} item${missing > 1 ? 's' : ''} to help customers decide`);
        }
        if (itemsWithChoiceGroups < totalItems) {
            tips.push('Add customization options like size or toppings to increase order value');
        }
        if (this.categories.length < 3) {
            tips.push('Create more categories to organize your menu better');
        }
    }

    this.menuStrength = {
        score: Math.min(score, 100),
        tips,
        lastCalculated: new Date()
    };

    return this.menuStrength;
};

// Get all items flat list
MenuSchema.methods.getAllItems = function() {
    const items = [];
    this.categories.forEach(category => {
        category.items.forEach(item => {
            items.push({
                ...item.toObject(),
                categoryId: category._id,
                categoryName: category.name
            });
        });
    });
    return items;
};

// Find item by ID
MenuSchema.methods.findItemById = function(itemId) {
    for (const category of this.categories) {
        const item = category.items.id(itemId);
        if (item) {
            return {
                item,
                category
            };
        }
    }
    return null;
};

// Static method to get menu by restaurant
MenuSchema.statics.getMenuByRestaurant = async function(restaurantId) {
    let menu = await this.findOne({ restaurantId });
    
    if (!menu) {
        menu = await this.create({
            restaurantId,
            categories: []
        });
    }
    
    return menu;
};

module.exports = mongoose.model('Menu', MenuSchema);
