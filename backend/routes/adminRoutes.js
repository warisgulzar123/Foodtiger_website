const express = require('express');
const router = express.Router();

const { getStats, getChartData, getRecentActivity, getTopRestaurants, getTopRiders, getOrderDistribution, getSystemHealth } = require('../controllers/adminDashboardController');
const { getUsers, getUserById, updateUserStatus, deleteUser } = require('../controllers/adminUserController');
const { getRestaurants, getPendingRestaurants, getVerifiedRestaurants, getRestaurantDetails, approveRestaurant, rejectRestaurant, updateCommission, deleteRestaurant } = require('../controllers/adminRestaurantController');
const { getRiders, getPendingRiders, getVerifiedRiders, getRejectedRiders, getRiderDocuments, approveRider, rejectRider, suspendRider, reactivateRider, updateRiderStatus, getRiderStats } = require('../controllers/adminRiderController');
const { getAllOrders, getOrderDetails, processRefund, resolveDispute, updateOrderStatus } = require('../controllers/adminOrderController');
const { getFinanceOverview, getTransactions, getPendingPayouts, processPayouts, generateReport } = require('../controllers/adminFinanceController');
const { 
    getBanners, getBanner, createBanner, updateBanner, deleteBanner, toggleBanner, uploadBannerImage,
    getPromotions, getPromotion, createPromotion, updatePromotion, togglePromotion, deletePromotion, generatePromoCode 
} = require('../controllers/contentController');
const multer = require('multer');

const { protect, authorize } = require('../middleware/auth');

// Configure multer for image uploads
const storage = multer.memoryStorage();
const upload = multer({ 
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'), false);
        }
    }
});

// Protect and strictly authorize all admin routes
router.use(protect);
router.use(authorize('admin')); // Only super_admin/admin can access

// --- Dashboard ---
router.get('/dashboard/stats', getStats);
router.get('/dashboard/charts', getChartData);
router.get('/dashboard/activity', getRecentActivity);
router.get('/dashboard/top-restaurants', getTopRestaurants);
router.get('/dashboard/top-riders', getTopRiders);
router.get('/dashboard/order-distribution', getOrderDistribution);
router.get('/dashboard/health', getSystemHealth);

// --- User Management ---
router.get('/users', getUsers);
router.get('/users/:id', getUserById);
router.put('/users/:id/status', updateUserStatus);
router.delete('/users/:id', deleteUser);

// --- Restaurant Management ---
router.get('/restaurants/pending', getPendingRestaurants);
router.get('/restaurants/verified', getVerifiedRestaurants);
router.get('/restaurants', getRestaurants);
router.get('/restaurants/:id', getRestaurantDetails);
router.put('/restaurants/:id/approve', approveRestaurant);
router.put('/restaurants/:id/reject', rejectRestaurant);
router.put('/restaurants/:id/commission', updateCommission);
router.delete('/restaurants/:id', deleteRestaurant);

// --- Rider Management ---
router.get('/riders', getRiders);
router.get('/riders/pending', getPendingRiders);
router.get('/riders/verified', getVerifiedRiders);
router.get('/riders/rejected', getRejectedRiders);
router.get('/riders/:id/documents', getRiderDocuments);
router.get('/riders/:id/stats', getRiderStats);
router.put('/riders/:id/approve', approveRider);
router.put('/riders/:id/reject', rejectRider);
router.put('/riders/:id/suspend', suspendRider);
router.put('/riders/:id/reactivate', reactivateRider);
router.put('/riders/:id/status', updateRiderStatus);

// --- Order Management ---
router.get('/orders', getAllOrders);
router.get('/orders/:id', getOrderDetails);
router.put('/orders/:id/status', updateOrderStatus);
router.post('/orders/:id/refund', processRefund);
router.post('/orders/:id/resolve-dispute', resolveDispute);

// --- Financial Management ---
router.get('/finance/overview', getFinanceOverview);
router.get('/finance/transactions', getTransactions);
router.get('/finance/payouts/pending', getPendingPayouts);
router.post('/finance/payouts/process', processPayouts);
router.get('/finance/reports', generateReport);

// --- Content Management ---
// Banners
router.get('/banners', getBanners);
router.get('/banners/:id', getBanner);
router.post('/banners', createBanner);
router.post('/banners/upload-image', upload.single('image'), uploadBannerImage);
router.put('/banners/:id', updateBanner);
router.put('/banners/:id/toggle', toggleBanner);
router.delete('/banners/:id', deleteBanner);

// Promotions
router.get('/promos', getPromotions);
router.get('/promos/generate-code', generatePromoCode);
router.get('/promos/:id', getPromotion);
router.post('/promos', createPromotion);
router.put('/promos/:id', updatePromotion);
router.put('/promos/:id/toggle', togglePromotion);
router.delete('/promos/:id', deletePromotion);

module.exports = router;
