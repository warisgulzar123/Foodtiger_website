const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { createPaymentIntent } = require('../controllers/paymentController');

router.post('/create-payment-intent', protect, authorize('customer'), createPaymentIntent);

module.exports = router;
