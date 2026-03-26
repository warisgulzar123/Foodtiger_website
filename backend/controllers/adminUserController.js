const User = require('../models/User');
const Order = require('../models/Order');

// @desc    Get users (customers) based on role/status filters
// @route   GET /api/admin/users
// @access  Private/Admin
exports.getUsers = async (req, res, next) => {
    try {
        const { role, status, search, startDate, endDate, page = 1, limit = 20 } = req.query;
        let query = {};

        // Defaults to customer if not specified
        if (role) { query.role = role; } else { query.role = 'customer'; }
        if (status) query.status = status;

        if (startDate || endDate) {
            query.createdAt = {};
            if (startDate) query.createdAt.$gte = new Date(startDate);
            if (endDate) query.createdAt.$lte = new Date(endDate);
        }

        const skip = (page - 1) * limit;
        
        // If search term, filter after query
        if (search) {
            const allUsers = await User.find(query)
                .select('-password -__v -resetPasswordToken -resetPasswordExpire')
                .sort('-createdAt');
            
            const searchLower = search.toLowerCase();
            const searchRegex = new RegExp(search, 'i');
            
            const filteredUsers = allUsers.filter(user => {
                const nameMatch = user.name?.toLowerCase().includes(searchLower);
                const emailMatch = user.email?.toLowerCase().includes(searchLower);
                const phoneMatch = user.phone?.includes(search);
                return nameMatch || emailMatch || phoneMatch;
            });
            
            const total = filteredUsers.length;
            const paginatedUsers = filteredUsers.slice(skip, skip + parseInt(limit));
            
            return res.status(200).json({
                success: true,
                count: paginatedUsers.length,
                pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
                data: paginatedUsers
            });
        }

        const users = await User.find(query)
            .select('-password -__v -resetPasswordToken -resetPasswordExpire')
            .skip(skip)
            .limit(parseInt(limit))
            .sort('-createdAt');

        const total = await User.countDocuments(query);

        res.status(200).json({
            success: true,
            count: users.length,
            pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) },
            data: users
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Get user details (with order history)
// @route   GET /api/admin/users/:id
// @access  Private/Admin
exports.getUserById = async (req, res, next) => {
    try {
        const user = await User.findById(req.params.id).select('-password');
        if (!user) return res.status(404).json({ success: false, error: 'User not found' });

        const orders = await Order.find({ customer: user._id }).sort('-createdAt').limit(10);

        res.status(200).json({ success: true, data: { user, recentOrders: orders } });
    } catch (err) {
        next(err);
    }
};

// @desc    Toggle user status (Suspend/Activate)
// @route   PUT /api/admin/users/:id/status
// @access  Private/Admin
exports.updateUserStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        const user = await User.findById(req.params.id);

        if (!user) return res.status(404).json({ success: false, error: 'User not found' });

        user.status = status;
        await user.save();

        res.status(200).json({ success: true, data: user });
    } catch (err) {
        next(err);
    }
};

// @desc    Delete User
// @route   DELETE /api/admin/users/:id
// @access  Private/Admin
exports.deleteUser = async (req, res, next) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, error: 'User not found' });

        await User.findByIdAndDelete(req.params.id);
        res.status(200).json({ success: true, data: {} });
    } catch (err) {
        next(err);
    }
};
