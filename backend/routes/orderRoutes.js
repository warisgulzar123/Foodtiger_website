const express = require('express');
const router = express.Router();
const {
    validateCart,
    createOrder,
    getMyOrders,
    getOrderById,
    cancelOrder
} = require('../controllers/orderController');
const { protect, authorize } = require('../middleware/auth');
const { validateDeliveryAddress } = require('../middleware/karachiValidator');

// Debug middleware for createOrder
const debugBody = (req, res, next) => {
    console.log('🔍 DEBUG orderRoutes - req.body keys:', Object.keys(req.body));
    console.log('🔍 DEBUG orderRoutes - deliveryAddress:', req.body.deliveryAddress);
    next();
};

router.post('/validate-cart', validateCart);
router.post('/', protect, authorize('customer'), debugBody, validateDeliveryAddress, createOrder);
router.get('/', protect, authorize('customer'), getMyOrders);
router.get('/:id', protect, getOrderById);
router.put('/:id/cancel', protect, authorize('customer'), cancelOrder);

module.exports = router;
