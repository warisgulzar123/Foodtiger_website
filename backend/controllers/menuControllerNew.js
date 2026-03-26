const Restaurant = require('../models/Restaurant');
const Menu = require('../models/Menu');
const ErrorResponse = require('../utils/ErrorResponse');
const asyncHandler = require('../middleware/asyncHandler');
const cloudinary = require('../config/cloudinary');

// @desc    Get full menu with categories and items
// @route   GET /api/restaurant/menu
// @access  Private (Restaurant)
exports.getMenu = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    
    let menu = await Menu.findOne({ restaurantId });
    
    if (!menu) {
        menu = await Menu.create({
            restaurantId,
            categories: []
        });
    }

    // Calculate menu strength
    menu.calculateMenuStrength();
    await menu.save();

    res.status(200).json({
        success: true,
        data: menu
    });
});

// @desc    Create menu category
// @route   POST /api/restaurant/menu/categories
// @access  Private (Restaurant)
exports.createCategory = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { name, description, image } = req.body;

    if (!name) {
        return next(new ErrorResponse('Category name is required', 400));
    }

    let menu = await Menu.findOne({ restaurantId });
    if (!menu) {
        menu = await Menu.create({ restaurantId, categories: [] });
    }

    // Get max order
    const maxOrder = menu.categories.reduce((max, cat) => Math.max(max, cat.order || 0), 0);

    menu.categories.push({
        name,
        description,
        image: image || null,
        order: maxOrder + 1,
        items: []
    });

    await menu.save();

    res.status(201).json({
        success: true,
        data: menu.categories[menu.categories.length - 1]
    });
});

// @desc    Update menu category
// @route   PUT /api/restaurant/menu/categories/:categoryId
// @access  Private (Restaurant)
exports.updateCategory = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { categoryId } = req.params;
    const { name, description, image, order, isAvailable } = req.body;

    const menu = await Menu.findOne({ restaurantId });
    if (!menu) {
        return next(new ErrorResponse('Menu not found', 404));
    }

    const category = menu.categories.id(categoryId);
    if (!category) {
        return next(new ErrorResponse('Category not found', 404));
    }

    if (name !== undefined) category.name = name;
    if (description !== undefined) category.description = description;
    if (image !== undefined) category.image = image;
    if (order !== undefined) category.order = order;
    if (isAvailable !== undefined) category.isAvailable = isAvailable;

    await menu.save();

    res.status(200).json({
        success: true,
        data: category
    });
});

// @desc    Delete menu category
// @route   DELETE /api/restaurant/menu/categories/:categoryId
// @access  Private (Restaurant)
exports.deleteCategory = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { categoryId } = req.params;

    const menu = await Menu.findOne({ restaurantId });
    if (!menu) {
        return next(new ErrorResponse('Menu not found', 404));
    }

    const categoryIndex = menu.categories.findIndex(c => c._id.toString() === categoryId);
    if (categoryIndex === -1) {
        return next(new ErrorResponse('Category not found', 404));
    }

    menu.categories.splice(categoryIndex, 1);
    await menu.save();

    res.status(200).json({
        success: true,
        message: 'Category deleted'
    });
});

// @desc    Reorder categories
// @route   PUT /api/restaurant/menu/categories/reorder
// @access  Private (Restaurant)
exports.reorderCategories = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { order } = req.body; // Array of category IDs in new order

    const menu = await Menu.findOne({ restaurantId });
    if (!menu) {
        return next(new ErrorResponse('Menu not found', 404));
    }

    // Update order based on position in array
    order.forEach((categoryId, index) => {
        const category = menu.categories.id(categoryId);
        if (category) {
            category.order = index;
        }
    });

    await menu.save();

    res.status(200).json({
        success: true,
        message: 'Categories reordered'
    });
});

// @desc    Create menu item
// @route   POST /api/restaurant/menu/categories/:categoryId/items
// @access  Private (Restaurant)
exports.createMenuItem = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { categoryId } = req.params;
    const { name, description, price, image, isPopular, isAvailable, preparationTime, dietary, choiceGroups, stock } = req.body;

    if (!name || price === undefined) {
        return next(new ErrorResponse('Item name and price are required', 400));
    }

    const menu = await Menu.findOne({ restaurantId });
    if (!menu) {
        return next(new ErrorResponse('Menu not found', 404));
    }

    const category = menu.categories.id(categoryId);
    if (!category) {
        return next(new ErrorResponse('Category not found', 404));
    }

    // Get max order in category
    const maxOrder = category.items.reduce((max, item) => Math.max(max, item.order || 0), 0);

    category.items.push({
        name,
        description,
        price,
        image: image || null,
        isPopular: isPopular || false,
        isAvailable: isAvailable !== undefined ? isAvailable : true,
        preparationTime: preparationTime || 15,
        dietary: dietary || [],
        choiceGroups: choiceGroups || [],
        stock: stock !== undefined ? stock : null,
        order: maxOrder + 1
    });

    await menu.save();
    menu.calculateMenuStrength();
    await menu.save();

    res.status(201).json({
        success: true,
        data: category.items[category.items.length - 1]
    });
});

// @desc    Update menu item
// @route   PUT /api/restaurant/menu/categories/:categoryId/items/:itemId
// @access  Private (Restaurant)
exports.updateMenuItem = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { categoryId, itemId } = req.params;
    const updateData = req.body;

    const menu = await Menu.findOne({ restaurantId });
    if (!menu) {
        return next(new ErrorResponse('Menu not found', 404));
    }

    const category = menu.categories.id(categoryId);
    if (!category) {
        return next(new ErrorResponse('Category not found', 404));
    }

    const item = category.items.id(itemId);
    if (!item) {
        return next(new ErrorResponse('Item not found', 404));
    }

    // Update fields
    const updatableFields = ['name', 'description', 'price', 'image', 'isPopular', 'isAvailable', 'preparationTime', 'dietary', 'choiceGroups', 'stock', 'order'];
    
    updatableFields.forEach(field => {
        if (updateData[field] !== undefined) {
            item[field] = updateData[field];
        }
    });

    await menu.save();
    menu.calculateMenuStrength();
    await menu.save();

    res.status(200).json({
        success: true,
        data: item
    });
});

// @desc    Delete menu item
// @route   DELETE /api/restaurant/menu/categories/:categoryId/items/:itemId
// @access  Private (Restaurant)
exports.deleteMenuItem = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { categoryId, itemId } = req.params;

    const menu = await Menu.findOne({ restaurantId });
    if (!menu) {
        return next(new ErrorResponse('Menu not found', 404));
    }

    const category = menu.categories.id(categoryId);
    if (!category) {
        return next(new ErrorResponse('Category not found', 404));
    }

    const itemIndex = category.items.findIndex(i => i._id.toString() === itemId);
    if (itemIndex === -1) {
        return next(new ErrorResponse('Item not found', 404));
    }

    category.items.splice(itemIndex, 1);
    await menu.save();
    menu.calculateMenuStrength();
    await menu.save();

    res.status(200).json({
        success: true,
        message: 'Item deleted'
    });
});

// @desc    Toggle item availability
// @route   PUT /api/restaurant/menu/categories/:categoryId/items/:itemId/toggle
// @access  Private (Restaurant)
exports.toggleItemAvailability = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { categoryId, itemId } = req.params;

    const menu = await Menu.findOne({ restaurantId });
    if (!menu) {
        return next(new ErrorResponse('Menu not found', 404));
    }

    const category = menu.categories.id(categoryId);
    if (!category) {
        return next(new ErrorResponse('Category not found', 404));
    }

    const item = category.items.id(itemId);
    if (!item) {
        return next(new ErrorResponse('Item not found', 404));
    }

    item.isAvailable = !item.isAvailable;
    await menu.save();

    res.status(200).json({
        success: true,
        data: item
    });
});

// @desc    Upload item image
// @route   POST /api/restaurant/menu/upload-image
// @access  Private (Restaurant)
exports.uploadItemImage = asyncHandler(async (req, res, next) => {
    if (!req.file) {
        return next(new ErrorResponse('Please upload an image', 400));
    }

    const result = await cloudinary.uploader.upload(req.file.path, {
        folder: `FoodTiger/menu-items/${req.restaurant._id}`,
        transformation: [
            { width: 800, height: 600, crop: 'fill' },
            { quality: 'auto' }
        ]
    });

    res.status(200).json({
        success: true,
        data: {
            url: result.secure_url,
            publicId: result.public_id
        }
    });
});

// @desc    Add choice group to item
// @route   POST /api/restaurant/menu/categories/:categoryId/items/:itemId/choice-groups
// @access  Private (Restaurant)
exports.addChoiceGroup = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { categoryId, itemId } = req.params;
    const { name, type, required, min, max, options } = req.body;

    if (!name) {
        return next(new ErrorResponse('Choice group name is required', 400));
    }

    const menu = await Menu.findOne({ restaurantId });
    if (!menu) {
        return next(new ErrorResponse('Menu not found', 404));
    }

    const category = menu.categories.id(categoryId);
    if (!category) {
        return next(new ErrorResponse('Category not found', 404));
    }

    const item = category.items.id(itemId);
    if (!item) {
        return next(new ErrorResponse('Item not found', 404));
    }

    item.choiceGroups.push({
        name,
        type: type || 'single',
        required: required || false,
        min: min || 0,
        max: max || 1,
        options: options || []
    });

    await menu.save();

    res.status(201).json({
        success: true,
        data: item.choiceGroups[item.choiceGroups.length - 1]
    });
});

// @desc    Update choice group
// @route   PUT /api/restaurant/menu/categories/:categoryId/items/:itemId/choice-groups/:groupId
// @access  Private (Restaurant)
exports.updateChoiceGroup = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { categoryId, itemId, groupId } = req.params;
    const updateData = req.body;

    const menu = await Menu.findOne({ restaurantId });
    if (!menu) {
        return next(new ErrorResponse('Menu not found', 404));
    }

    const category = menu.categories.id(categoryId);
    if (!category) {
        return next(new ErrorResponse('Category not found', 404));
    }

    const item = category.items.id(itemId);
    if (!item) {
        return next(new ErrorResponse('Item not found', 404));
    }

    const choiceGroup = item.choiceGroups.id(groupId);
    if (!choiceGroup) {
        return next(new ErrorResponse('Choice group not found', 404));
    }

    const updatableFields = ['name', 'type', 'required', 'min', 'max', 'options'];
    updatableFields.forEach(field => {
        if (updateData[field] !== undefined) {
            choiceGroup[field] = updateData[field];
        }
    });

    await menu.save();

    res.status(200).json({
        success: true,
        data: choiceGroup
    });
});

// @desc    Delete choice group
// @route   DELETE /api/restaurant/menu/categories/:categoryId/items/:itemId/choice-groups/:groupId
// @access  Private (Restaurant)
exports.deleteChoiceGroup = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { categoryId, itemId, groupId } = req.params;

    const menu = await Menu.findOne({ restaurantId });
    if (!menu) {
        return next(new ErrorResponse('Menu not found', 404));
    }

    const category = menu.categories.id(categoryId);
    if (!category) {
        return next(new ErrorResponse('Category not found', 404));
    }

    const item = category.items.id(itemId);
    if (!item) {
        return next(new ErrorResponse('Item not found', 404));
    }

    const groupIndex = item.choiceGroups.findIndex(g => g._id.toString() === groupId);
    if (groupIndex === -1) {
        return next(new ErrorResponse('Choice group not found', 404));
    }

    item.choiceGroups.splice(groupIndex, 1);
    await menu.save();

    res.status(200).json({
        success: true,
        message: 'Choice group deleted'
    });
});

// @desc    Get menu strength score
// @route   GET /api/restaurant/menu/strength
// @access  Private (Restaurant)
exports.getMenuStrength = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;

    const menu = await Menu.findOne({ restaurantId });
    if (!menu) {
        return next(new ErrorResponse('Menu not found', 404));
    }

    menu.calculateMenuStrength();
    await menu.save();

    res.status(200).json({
        success: true,
        data: menu.menuStrength
    });
});

// @desc    Bulk upload items
// @route   POST /api/restaurant/menu/bulk-upload
// @access  Private (Restaurant)
exports.bulkUploadItems = asyncHandler(async (req, res, next) => {
    const restaurantId = req.restaurant._id;
    const { items } = req.body; // Array of items with category assignment

    if (!items || !Array.isArray(items) || items.length === 0) {
        return next(new ErrorResponse('Items array is required', 400));
    }

    const menu = await Menu.findOne({ restaurantId });
    if (!menu) {
        return next(new ErrorResponse('Menu not found', 404));
    }

    const results = {
        success: 0,
        failed: 0,
        errors: []
    };

    for (const itemData of items) {
        try {
            const { categoryName, name, description, price, ...rest } = itemData;

            // Find or create category
            let category = menu.categories.find(c => c.name.toLowerCase() === categoryName?.toLowerCase());
            
            if (!category) {
                menu.categories.push({
                    name: categoryName,
                    items: []
                });
                category = menu.categories[menu.categories.length - 1];
            }

            // Add item
            category.items.push({
                name,
                description,
                price,
                ...rest,
                isAvailable: true
            });

            results.success++;
        } catch (error) {
            results.failed++;
            results.errors.push({
                item: itemData.name,
                error: error.message
            });
        }
    }

    await menu.save();
    menu.calculateMenuStrength();
    await menu.save();

    res.status(200).json({
        success: true,
        data: results
    });
});

module.exports = exports;
