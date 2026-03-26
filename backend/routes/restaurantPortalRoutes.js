const express = require('express');
const router = express.Router();

const {
    getDashboardStats,
    getOrders,
    getLiveOrders,
    updateOrderStatus,
    acceptOrder,
    rejectOrder,
    startPreparing,
    markReady,
    getAnalytics,
    toggleRestaurantStatus,
    getProfile,
    updateProfile,
    getApprovalStatus
} = require('../controllers/restaurantPortalController');

const {
    getMenu,
    getCategories,
    createCategory,
    updateCategory,
    deleteCategory,
    createMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleMenuItemAvailability,
    uploadMenuItemImage
} = require('../controllers/menuController');

const { protect, authorize, requireRestaurantApproval } = require('../middleware/auth');
const upload = require('../middleware/upload');

// All routes require authentication and 'restaurant' role
router.use(protect);
router.use(authorize('restaurant'));

// Approval status route - accessible even for pending restaurants
router.get('/status', getApprovalStatus);

// All other routes require restaurant approval
router.use(requireRestaurantApproval);

// Dashboard & Analytics
router.get('/dashboard', getDashboardStats);
router.get('/analytics', getAnalytics);
router.put('/status', toggleRestaurantStatus);
router.get('/profile', getProfile);
router.put('/profile', updateProfile);

// Orders
router.get('/orders', getOrders);
router.get('/orders/live', getLiveOrders);
router.put('/orders/:id/status', updateOrderStatus);

// Unified order status endpoint (singular 'order' for cleaner API)
router.put('/order/:id/status', updateOrderStatus);
router.put('/order/:id/accept', acceptOrder);
router.put('/order/:id/reject', rejectOrder);
router.put('/order/:id/preparing', startPreparing);
router.put('/order/:id/ready', markReady);

// Menu Management
router.get('/menu', getMenu);
router.get('/menu/categories', getCategories);

// Image Upload
router.post('/menu/upload-image', upload.single('image'), uploadMenuItemImage);

// Categories
router.post('/menu/categories', createCategory);
router.put('/menu/categories/:id', updateCategory);
router.delete('/menu/categories/:id', deleteCategory);

// Items (nested under categories)
router.post('/menu/categories/:categoryId/items', createMenuItem);
router.put('/menu/categories/:categoryId/items/:itemId', updateMenuItem);
router.delete('/menu/categories/:categoryId/items/:itemId', deleteMenuItem);
router.put('/menu/categories/:categoryId/items/:itemId/toggle', toggleMenuItemAvailability);

module.exports = router;
