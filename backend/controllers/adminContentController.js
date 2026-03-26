const ErrorResponse = require('../utils/ErrorResponse');

// NOTE: Content Management typically involves CMS models for Banners, Promo Codes, Notifications.
// For the scope of this file we will provide mocked successful JSON responses so the Frontend
// RTK Query can properly render the dashboard blocks.

// @desc    Manage Banners (GET)
// @route   GET /api/admin/banners
// @access  Private/Admin
exports.getBanners = async (req, res, next) => {
    res.status(200).json({
        success: true, data: [
            { id: 1, title: "Summer Sale", imageUrl: "https://placehold.co/1200x400", active: true },
            { id: 2, title: "Burger Fiesta", imageUrl: "https://placehold.co/1200x400", active: true }
        ]
    });
};

// @desc    Create/Update Banner
// @route   POST|PUT /api/admin/banners(/:id)
// @access  Private/Admin
exports.manageBanners = async (req, res, next) => {
    res.status(200).json({ success: true, data: { ...req.body, id: Date.now() } });
};

// @desc    Delete Banner
// @route   DELETE /api/admin/banners/:id
// @access  Private/Admin
exports.deleteBanner = async (req, res, next) => {
    res.status(200).json({ success: true, data: {} });
};

// @desc    Manage Promotions (GET)
// @route   GET /api/admin/promotions
// @access  Private/Admin
exports.getPromotions = async (req, res, next) => {
    res.status(200).json({
        success: true, data: [
            { id: 1, code: "WELCOME50", discountPerc: 50, maxDiscount: 200, active: true },
            { id: 2, code: "HDFCSAVE", discountPerc: 20, maxDiscount: 100, active: true }
        ]
    });
};

// @desc    Create/Update promotion
// @route   POST|PUT /api/admin/promotions(/:id)
// @access  Private/Admin
exports.managePromotions = async (req, res, next) => {
    res.status(200).json({ success: true, data: { ...req.body, id: Date.now() } });
};

// @desc    Send Push Notification (simulated)
// @route   POST /api/admin/notifications
// @access  Private/Admin
exports.sendNotification = async (req, res, next) => {
    const { title, message, audience } = req.body;
    // In real app: Push to Firebase Cloud Messaging (FCM) or Expo Push array
    res.status(200).json({ success: true, message: `Push notification queued for ${audience}` });
};
