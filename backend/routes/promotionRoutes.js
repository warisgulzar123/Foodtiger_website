const express = require('express');
const router = express.Router();
const { 
    getPromotions, 
    getActivePromotions, 
    createPromotion, 
    updatePromotion, 
    deletePromotion,
    validatePromotion,
    applyPromotion,
    getPromotionStats
} = require('../controllers/promotionController');
const { protect, authorize } = require('../middleware/auth');

// Public routes
router.get('/active', getActivePromotions);
router.post('/validate', protect, validatePromotion);

// Protected - Customer
router.post('/apply', protect, applyPromotion);

// Protected - Admin
router.use(protect);
router.use(authorize('admin', 'super_admin'));

router.get('/', getPromotions);
router.post('/', createPromotion);
router.put('/:id', updatePromotion);
router.delete('/:id', deletePromotion);
router.get('/:id/stats', getPromotionStats);

module.exports = router;
