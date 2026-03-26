const express = require('express');
const router = express.Router();

const {
    registerRider,
    getRiderStatus,
    toggleStatus,
    getAvailableOrders,
    acceptOrder,
    rejectOrder,
    updateOrderStatus,
    getEarnings,
    updateRiderProfile,
    getActiveDelivery,
    getDeliveryHistory,
    updateLocation,
    findNearbyRiders,
    notifyRidersForOrder,
    getRiderStats
} = require('../controllers/riderController');

const {
    getRiderProfile,
    updateRiderProfile: updateFullProfile,
    uploadDocuments
} = require('../controllers/riderProfileController');

const {
    registerStep1,
    verifyPhone,
    resendOTP,
    registerStep2,
    registerStep3,
    getRegistrationProgress,
    getRiderProfile: getFullProfile,
    updateRiderProfile: updateProfile,
    uploadDocument,
    submitForReview
} = require('../controllers/riderRegistrationController');

const { protect, authorize, requireRiderVerification } = require('../middleware/auth');
const upload = require('../middleware/upload');

const { sendOTP, verifyOTP, resendOTP: resendOTPLegacy } = require('../controllers/otpController');

// ============================================
// PUBLIC ROUTES (No auth required)
// ============================================
router.post('/send-otp', sendOTP);
router.post('/verify-otp', verifyOTP);
router.post('/resend-otp', resendOTPLegacy);
router.post('/register', registerRider);

// ============================================
// PROTECTED ROUTES - ALL RIDERS (including pending)
// ============================================
router.use(protect);
router.use(authorize('rider'));

// Status check - accessible to all riders regardless of status
// This MUST come before requireRiderVerification middleware
router.get('/status', getRiderStatus);
router.get('/register/progress', getRegistrationProgress);
router.post('/register/step1', registerStep1);
router.post('/register/step2', upload.fields([
    { name: 'license', maxCount: 1 },
    { name: 'cnicFront', maxCount: 1 },
    { name: 'cnicBack', maxCount: 1 },
    { name: 'vehicleImage', maxCount: 1 },
    { name: 'profilePhoto', maxCount: 1 }
]), registerStep2);
router.post('/register/step3', registerStep3);
router.post('/documents/:docType', upload.single('document'), uploadDocument);
router.get('/full-profile', getFullProfile);
router.put('/update-profile', updateProfile);
router.post('/submit-for-review', submitForReview);

// ============================================
// PROTECTED ROUTES - ACTIVE RIDERS ONLY
// ============================================
router.use(requireRiderVerification);

// Status and location
router.post('/status', toggleStatus);
router.post('/location', updateLocation);
router.get('/stats', getRiderStats);

// Orders
router.get('/available-orders', getAvailableOrders);
router.get('/active-delivery', getActiveDelivery);
router.get('/history', getDeliveryHistory);
router.post('/order/:id/accept', acceptOrder);
router.post('/order/:id/reject', rejectOrder);
router.put('/order/:id/status', updateOrderStatus);

// Earnings and profile
router.get('/earnings', getEarnings);
router.get('/profile', getRiderProfile);
router.put('/profile', updateFullProfile);
router.post('/documents', uploadDocuments);

// Find nearby riders (for restaurant/system use)
router.post('/find-nearby', findNearbyRiders);
router.post('/notify-order', notifyRidersForOrder);

module.exports = router;
