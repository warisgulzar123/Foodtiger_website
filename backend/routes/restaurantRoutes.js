const express = require('express');
const router = express.Router();
const {
    getRestaurants,
    getNearbyRestaurants,
    getRestaurantById,
    getRestaurantMenu,
    getRestaurantReviews,
    registerStep1,
    uploadDocuments,
    completeOnboarding,
    getPendingRestaurants,
    updateApprovalStatus
} = require('../controllers/restaurantController');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

// All routes are public
router.route('/nearby').get(getNearbyRestaurants);
router.route('/').get(getRestaurants);
router.route('/:id').get(getRestaurantById);
router.route('/:id/menu').get(getRestaurantMenu);
router.route('/:id/reviews').get(getRestaurantReviews);

// Onboarding Routes
router.post('/register/step1', protect, authorize('restaurant', 'admin'), registerStep1);
router.put('/:id/documents', protect, authorize('restaurant', 'owner', 'admin'), upload.fields([
    { name: 'registrationCertificate', maxCount: 1 },
    { name: 'ownerIdFront', maxCount: 1 },
    { name: 'ownerIdBack', maxCount: 1 },
    { name: 'menuFile', maxCount: 1 }
]), uploadDocuments);
router.put('/:id/onboarding/complete', protect, authorize('restaurant', 'owner', 'admin'), completeOnboarding);

// Admin Routes
router.get('/admin/pending', protect, authorize('admin'), getPendingRestaurants);
router.put('/:id/approve', protect, authorize('admin'), updateApprovalStatus);

module.exports = router;
