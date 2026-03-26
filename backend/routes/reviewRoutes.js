const express = require('express');
const router = express.Router();
const { 
    getRestaurantReviews, 
    createReview, 
    respondToReview, 
    getMyReviews,
    deleteReview 
} = require('../controllers/reviewController');
const { protect, authorize } = require('../middleware/auth');

// Public routes
router.get('/restaurant/:restaurantId', getRestaurantReviews);

// Protected routes
router.use(protect);

// Customer routes
router.get('/my-reviews', getMyReviews);
router.post('/', authorize('customer'), createReview);
router.delete('/:id', deleteReview);

// Restaurant routes
router.post('/:id/respond', authorize('restaurant', 'admin'), respondToReview);

module.exports = router;
