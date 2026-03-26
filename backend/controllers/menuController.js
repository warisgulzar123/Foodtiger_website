const Restaurant = require('../models/Restaurant');
const MenuCategory = require('../models/MenuCategory');
const Menu = require('../models/Menu');
const ErrorResponse = require('../utils/ErrorResponse');
const asyncHandler = require('../middleware/asyncHandler');
const cloudinary = require('../config/cloudinary');

// @desc    Get full menu with categories and items
// @route   GET /api/restaurant/menu
// @access  Private (Restaurant)
exports.getMenu = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    
    // Get all categories for this restaurant from MenuCategory collection
    const categories = await MenuCategory.find({ restaurant: restaurantId }).sort('order');
    
    const menuData = {
        restaurantId,
        categories: categories || [],
        menuStrength: {
            score: 0,
            tips: [],
            lastCalculated: new Date()
        }
    };

    // Calculate menu strength
    let totalItems = 0;
    let itemsWithImages = 0;
    let itemsWithDescriptions = 0;
    
    categories.forEach(category => {
        category.items.forEach(item => {
            totalItems++;
            if (item.image?.url) itemsWithImages++;
            if (item.description) itemsWithDescriptions++;
        });
    });

    menuData.menuStrength.score = Math.min(totalItems * 2, 40) + Math.round((itemsWithImages / Math.max(totalItems, 1)) * 20) + Math.round((itemsWithDescriptions / Math.max(totalItems, 1)) * 15);
    
    if (totalItems === 0) {
        menuData.menuStrength.tips.push('Add menu items to get started');
    }

    res.status(200).json({
        success: true,
        data: menuData
    });
});

// @desc    Get categories list
// @route   GET /api/restaurant/menu/categories
// @access  Private/Restaurant
exports.getCategories = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    
    const categories = await MenuCategory.find({ restaurant: restaurantId })
        .select('name order items')
        .sort('order');

    res.status(200).json({
        success: true,
        data: categories
    });
});

// @desc    Create menu category
// @route   POST /api/restaurant/menu/categories
// @access  Private/Restaurant
exports.createCategory = async (req, res, next) => {
    try {
        const restaurantId = req.restaurant._id;
        const { name, order } = req.body;

        // Validate
        if (!name) return res.status(400).json({ success: false, error: 'Category name is required' });

        const category = await MenuCategory.create({
            restaurant: restaurantId,
            name,
            order: order || 0,
            items: []
        });

        res.status(201).json({ success: true, data: category });
    } catch (error) {
        next(error);
    }
};

// @desc    Update menu category
// @route   PUT /api/restaurant/menu/categories/:id
// @access  Private/Restaurant
exports.updateCategory = async (req, res, next) => {
    try {
        const restaurantId = req.restaurant._id;
        const { name, order } = req.body;

        const category = await MenuCategory.findOneAndUpdate(
            { _id: req.params.id, restaurant: restaurantId },
            { name, order },
            { new: true, runValidators: true }
        );

        if (!category) return res.status(404).json({ success: false, error: 'Category not found' });

        res.status(200).json({ success: true, data: category });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete menu category
// @route   DELETE /api/restaurant/menu/categories/:id
// @access  Private/Restaurant
exports.deleteCategory = async (req, res, next) => {
    try {
        const restaurantId = req.restaurant._id;

        const category = await MenuCategory.findOneAndDelete({
            _id: req.params.id,
            restaurant: restaurantId
        });

        if (!category) return res.status(404).json({ success: false, error: 'Category not found' });

        res.status(200).json({ success: true, data: {} });
    } catch (error) {
        next(error);
    }
};

// @desc    Add item to category
// @route   POST /api/restaurant/menu/categories/:categoryId/items
// @access  Private/Restaurant
exports.createMenuItem = async (req, res, next) => {
    try {
        const restaurantId = req.restaurant._id;
        const categoryId = req.params.categoryId;

        const category = await MenuCategory.findOne({ _id: categoryId, restaurant: restaurantId });
        if (!category) return res.status(404).json({ success: false, error: 'Category not found' });

        // In a real app, handle image upload to Cloudinary here if req.file exists.
        // Assuming image is pre-uploaded or sent as URL/public_id body for now.

        const newItem = {
            name: req.body.name,
            description: req.body.description,
            price: req.body.price,
            image: req.body.image, // { url, public_id }
            isAvailable: req.body.isAvailable !== undefined ? req.body.isAvailable : true,
            isPopular: req.body.isPopular || false,
            dietaryFlags: req.body.dietaryFlags || {},
            customizations: req.body.customizations || []
        };

        category.items.push(newItem);
        await category.save();

        res.status(201).json({ success: true, data: category });
    } catch (error) {
        next(error);
    }
};

// @desc    Update menu item
// @route   PUT /api/restaurant/menu/categories/:categoryId/items/:itemId
// @access  Private/Restaurant
exports.updateMenuItem = async (req, res, next) => {
    try {
        const restaurantId = req.restaurant._id;
        const { categoryId, itemId } = req.params;

        const category = await MenuCategory.findOne({ _id: categoryId, restaurant: restaurantId });
        if (!category) return res.status(404).json({ success: false, error: 'Category not found' });

        const itemIndex = category.items.findIndex(item => item._id.toString() === itemId);
        if (itemIndex === -1) return res.status(404).json({ success: false, error: 'Item not found' });

        // Update fields conditionally
        const fieldsToUpdate = ['name', 'description', 'price', 'image', 'isAvailable', 'isPopular', 'dietaryFlags', 'customizations'];

        fieldsToUpdate.forEach(field => {
            if (req.body[field] !== undefined) {
                category.items[itemIndex][field] = req.body[field];
            }
        });

        await category.save();

        res.status(200).json({ success: true, data: category });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete menu item
// @route   DELETE /api/restaurant/menu/categories/:categoryId/items/:itemId
// @access  Private/Restaurant
exports.deleteMenuItem = async (req, res, next) => {
    try {
        const restaurantId = req.restaurant._id;
        const { categoryId, itemId } = req.params;

        const category = await MenuCategory.findOne({ _id: categoryId, restaurant: restaurantId });
        if (!category) return res.status(404).json({ success: false, error: 'Category not found' });

        category.items = category.items.filter(item => item._id.toString() !== itemId);
        await category.save();

        // Emit real-time update via Socket.io
        const io = req.app.get('io');
        if (io) {
            io.to(`menu_${restaurantId}`).emit('menu_item_updated', {
                categoryId,
                itemId,
                updateType: 'delete',
                timestamp: Date.now()
            });
        }

        res.status(200).json({ success: true, data: category });
    } catch (error) {
        next(error);
    }
};

// @desc    Toggle item availability
// @route   PUT /api/restaurant/menu/categories/:categoryId/items/:itemId/toggle
// @access  Private/Restaurant
exports.toggleMenuItemAvailability = async (req, res, next) => {
    try {
        const restaurantId = req.restaurant._id;
        const { categoryId, itemId } = req.params;

        const category = await MenuCategory.findOne({ _id: categoryId, restaurant: restaurantId });
        if (!category) return res.status(404).json({ success: false, error: 'Category not found' });

        const item = category.items.id(itemId);
        if (!item) return res.status(404).json({ success: false, error: 'Item not found' });

        item.isAvailable = !item.isAvailable;
        await category.save();

        // Emit real-time update via Socket.io
        const io = req.app.get('io');
        if (io) {
            io.to(`menu_${restaurantId}`).emit('menu_item_updated', {
                categoryId,
                itemId,
                updateType: 'stock_toggle',
                item: { _id: item._id, isAvailable: item.isAvailable },
                timestamp: Date.now()
            });
        }

        res.status(200).json({ success: true, data: item });
    } catch (error) {
        next(error);
    }
};

// @desc    Upload menu item image
// @route   POST /api/restaurant/menu/upload-image
// @access  Private/Restaurant
exports.uploadMenuItemImage = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, error: 'No image uploaded' });
        }

        console.log('📤 Processing image upload...');

        // Convert buffer to base64 data URI for Cloudinary
        const b64 = Buffer.from(req.file.buffer).toString('base64');
        const dataURI = `data:${req.file.mimetype};base64,${b64}`;

        // Upload to Cloudinary
        const result = await cloudinary.uploader.upload(dataURI, {
            folder: 'foodtiger/menu-items',
            transformation: [
                { width: 800, height: 600, crop: 'fill' },
                { quality: 'auto' }
            ]
        });

        console.log(`✅ Menu image uploaded: ${result.secure_url}`);

        res.status(200).json({
            success: true,
            data: {
                url: result.secure_url,
                publicId: result.public_id
            }
        });
    } catch (error) {
        console.error('❌ Image upload error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Failed to upload image'
        });
    }
};

// @desc    Get all categories for restaurant
// @route   GET /api/restaurant/menu/categories
// @access  Private/Restaurant
exports.getCategories = async (req, res, next) => {
    try {
        const restaurantId = req.restaurant._id;
        
        console.log(`📋 Fetching categories for restaurant: ${restaurantId}`);

        const categories = await MenuCategory.find({ 
            restaurant: restaurantId,
            isActive: { $ne: false }
        }).sort('order');

        console.log(`✅ Found ${categories.length} categories`);

        res.status(200).json({
            success: true,
            data: categories
        });
    } catch (error) {
        console.error('❌ Error fetching categories:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};
