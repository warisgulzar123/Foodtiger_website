const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { protect, authorize } = require('../middleware/auth');
const {
    createApplication,
    getCurrentApplication,
    saveStep1,
    saveStep2,
    saveStep3,
    saveStep4,
    uploadDocument,
    submitApplication,
    getApplicationStatus,
    resubmitApplication,
    // Admin routes
    getPendingApplications,
    getApplicationDetails,
    startReview,
    approveApplication,
    rejectApplication,
    requestDocumentClarification
} = require('../controllers/restaurantOnboardingController');

// Configure multer for document uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/documents/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only JPEG, PNG, and PDF files are allowed.'), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// ============================================
// RESTAURANT OWNER ROUTES
// ============================================

// Create new application
router.post('/', protect, createApplication);

// Get current application
router.get('/current', protect, getCurrentApplication);

// Get application status
router.get('/status', protect, getApplicationStatus);

// Step 1 - Basic Information
router.put('/step1', protect, saveStep1);

// Upload document
router.post('/upload-document', protect, upload.single('document'), uploadDocument);

// Step 2 - Documents
router.put('/step2', protect, saveStep2);

// Step 3 - Bank Details
router.put('/step3', protect, saveStep3);

// Step 4 - Commercial Package
router.put('/step4', protect, saveStep4);

// Submit application
router.post('/submit', protect, submitApplication);

// Resubmit after rejection
router.post('/resubmit', protect, resubmitApplication);

// ============================================
// ADMIN ROUTES
// ============================================

// Get pending applications
router.get('/admin', protect, authorize('admin'), getPendingApplications);

// Get application details
router.get('/admin/:id', protect, authorize('admin'), getApplicationDetails);

// Start review
router.put('/admin/:id/review', protect, authorize('admin'), startReview);

// Approve application
router.put('/admin/:id/approve', protect, authorize('admin'), approveApplication);

// Reject application
router.put('/admin/:id/reject', protect, authorize('admin'), rejectApplication);

// Request document clarification
router.post('/admin/:id/request-document', protect, authorize('admin'), requestDocumentClarification);

module.exports = router;
