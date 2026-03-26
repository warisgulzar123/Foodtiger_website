const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Order = require('../models/Order');
const MenuCategory = require('../models/MenuCategory');

// @desc    Get pending restaurants
// @route   GET /api/admin/restaurants/pending
// @access  Private/Admin
exports.getPendingRestaurants = async (req, res, next) => {
    try {
        console.log('📋 FETCHING PENDING RESTAURANTS FOR ADMIN...');
        
        const { page = 1, limit = 20 } = req.query;
        const skip = (page - 1) * limit;

        // Debug: Count all restaurants
        const totalCount = await Restaurant.countDocuments({});
        console.log(`📊 Total restaurants in DB: ${totalCount}`);

        // Debug: Get all restaurants with their statuses
        const allRestaurants = await Restaurant.find({}).populate('owner', 'name email');
        console.log('📊 All restaurants:');
        allRestaurants.forEach((r, i) => {
            console.log(`  ${i + 1}. ${r.name} - Status: ${r.status} - Owner: ${r.owner?.email || r.owner?.name || 'N/A'}`);
        });

        // Find pending restaurants - use 'owner' field
        const restaurants = await Restaurant.find({ status: 'pending' })
            .populate('owner', 'name email phone')
            .skip(skip)
            .limit(parseInt(limit))
            .sort('-createdAt');

        const total = await Restaurant.countDocuments({ status: 'pending' });
        
        console.log(`✅ Found ${restaurants.length} pending restaurants`);

        res.status(200).json({
            success: true,
            count: restaurants.length,
            pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
            data: restaurants
        });
    } catch (err) {
        console.error('❌ Error fetching pending restaurants:', err);
        next(err);
    }
};

// @desc    Get restaurants
// @route   GET /api/admin/restaurants
// @access  Private/Admin
exports.getRestaurants = async (req, res, next) => {
    try {
        const { status, page = 1, limit = 20 } = req.query;
        let query = {};
        if (status) query.status = status;

        const skip = (page - 1) * limit;
        const restaurants = await Restaurant.find(query)
            .populate('owner', 'name email phone')
            .skip(skip)
            .limit(parseInt(limit))
            .sort('-createdAt');

        const total = await Restaurant.countDocuments(query);

        res.status(200).json({
            success: true,
            count: restaurants.length,
            pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
            data: restaurants
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Get verified restaurants (approved)
// @route   GET /api/admin/restaurants/verified
// @access  Private/Admin
exports.getVerifiedRestaurants = async (req, res, next) => {
    try {
        const { page = 1, limit = 20, search } = req.query;
        const skip = (page - 1) * limit;

        // Build query for approved restaurants
        let query = { status: 'approved', isApproved: true };

        // Add search filter if provided
        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { businessEmail: { $regex: search, $options: 'i' } },
                { city: { $regex: search, $options: 'i' } }
            ];
        }

        const restaurants = await Restaurant.find(query)
            .populate('owner', 'name email phone')
            .skip(skip)
            .limit(parseInt(limit))
            .sort('-updatedAt');

        const total = await Restaurant.countDocuments(query);

        res.status(200).json({
            success: true,
            count: restaurants.length,
            pagination: { 
                page: parseInt(page), 
                limit: parseInt(limit), 
                total, 
                pages: Math.ceil(total / limit) 
            },
            data: restaurants
        });
    } catch (err) {
        console.error('❌ Error fetching verified restaurants:', err);
        next(err);
    }
};

// @desc    Get restaurant details (with documents, menus, orders)
// @route   GET /api/admin/restaurants/:id
// @access  Private/Admin
exports.getRestaurantDetails = async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findById(req.params.id)
            .populate('owner', 'name email phone');
        
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        const menu = await MenuCategory.findOne({ restaurant: restaurant._id });
        const recentOrders = await Order.find({ restaurant: restaurant._id }).sort('-createdAt').limit(10);

        res.status(200).json({ success: true, data: { restaurant, menu, recentOrders } });
    } catch (err) {
        next(err);
    }
};

// @desc    Approve pending restaurant
// @route   PUT /api/admin/restaurants/:id/approve
// @access  Private/Admin
exports.approveRestaurant = async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findById(req.params.id);
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        restaurant.status = 'approved';
        restaurant.isApproved = true;
        await restaurant.save();

        // Also update the owner's user status
        await User.findByIdAndUpdate(restaurant.owner, { status: 'active' });

        console.log(`✅ Restaurant approved: ${restaurant.name}`);

        res.status(200).json({ 
            success: true, 
            data: restaurant,
            message: 'Restaurant approved successfully' 
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Reject pending restaurant
// @route   PUT /api/admin/restaurants/:id/reject
// @access  Private/Admin
exports.rejectRestaurant = async (req, res, next) => {
    try {
        const { reason } = req.body;
        
        if (!reason) {
            return res.status(400).json({ success: false, error: 'Rejection reason is required' });
        }

        const restaurant = await Restaurant.findById(req.params.id);
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        restaurant.status = 'rejected';
        restaurant.rejectionReason = reason;
        await restaurant.save();

        // Also update the owner's user status
        await User.findByIdAndUpdate(restaurant.owner, { 
            status: 'rejected',
            statusReason: reason
        });

        console.log(`❌ Restaurant rejected: ${restaurant.name} - Reason: ${reason}`);

        res.status(200).json({ 
            success: true, 
            data: restaurant,
            message: 'Restaurant rejected' 
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Update global commission percentage
// @route   PUT /api/admin/restaurants/:id/commission
// @access  Private/Admin
exports.updateCommission = async (req, res, next) => {
    try {
        const { commissionRate } = req.body;
        const restaurant = await Restaurant.findById(req.params.id);
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        if (commissionRate < 0 || commissionRate > 100) {
            return res.status(400).json({ success: false, error: 'Commission rate must be between 0 and 100' });
        }

        restaurant.commission = commissionRate;
        await restaurant.save();

        res.status(200).json({ success: true, data: restaurant });
    } catch (err) {
        next(err);
    }
};

// @desc    Delete restaurant
// @route   DELETE /api/admin/restaurants/:id
// @access  Private/Admin
exports.deleteRestaurant = async (req, res, next) => {
    try {
        const restaurant = await Restaurant.findById(req.params.id);
        if (!restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        const restaurantId = restaurant._id;
        const restaurantName = restaurant.name;

        // Delete associated menu categories
        await MenuCategory.deleteMany({ restaurant: restaurantId });
        
        // Delete associated orders
        await Order.deleteMany({ restaurant: restaurantId });
        
        // Delete the restaurant
        await Restaurant.findByIdAndDelete(req.params.id);

        console.log(`🗑️ Restaurant deleted: ${restaurantName}`);

        res.status(200).json({ 
            success: true, 
            message: 'Restaurant deleted successfully',
            data: { _id: restaurantId, name: restaurantName }
        });
    } catch (err) {
        console.error('❌ Error deleting restaurant:', err);
        next(err);
    }
};
