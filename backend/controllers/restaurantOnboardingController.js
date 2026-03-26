const RestaurantApplication = require('../models/RestaurantApplication');
const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const ErrorResponse = require('../utils/ErrorResponse');
const asyncHandler = require('../middleware/asyncHandler');
const cloudinary = require('../config/cloudinary');
const emailService = require('../services/emailService');

// @desc    Create new application (Step 1 start)
// @route   POST /api/restaurant-application
// @access  Private (authenticated user)
exports.createApplication = asyncHandler(async (req, res, next) => {
    // Check if user already has a pending/approved application
    const existingApp = await RestaurantApplication.findOne({
        ownerId: req.user.id,
        status: { $in: ['draft', 'submitted', 'under_review', 'approved'] }
    });

    if (existingApp) {
        return next(new ErrorResponse(
            'You already have an existing application. Please complete or check its status.',
            400
        ));
    }

    const application = await RestaurantApplication.create({
        ownerId: req.user.id,
        status: 'draft',
        currentStep: 1
    });

    res.status(201).json({
        success: true,
        data: application
    });
});

// @desc    Get current application
// @route   GET /api/restaurant-application/current
// @access  Private
exports.getCurrentApplication = asyncHandler(async (req, res, next) => {
    const application = await RestaurantApplication.findOne({
        ownerId: req.user.id
    }).sort('-createdAt');

    if (!application) {
        return next(new ErrorResponse('No application found', 404));
    }

    res.status(200).json({
        success: true,
        data: application
    });
});

// @desc    Save Step 1 - Basic Information
// @route   PUT /api/restaurant-application/step1
// @access  Private
exports.saveStep1 = asyncHandler(async (req, res, next) => {
    const {
        restaurantName,
        email,
        phone,
        alternatePhone,
        street,
        area,
        city,
        lat,
        lng,
        cuisineTypes,
        businessRegistrationNumber,
        taxId,
        description
    } = req.body;

    let application = await RestaurantApplication.findOne({ ownerId: req.user.id });

    if (!application) {
        application = await RestaurantApplication.create({
            ownerId: req.user.id,
            status: 'draft'
        });
    }

    // Check if can edit
    if (!['draft', 'rejected'].includes(application.status)) {
        return next(new ErrorResponse('Cannot edit application at this stage', 400));
    }

    application.basicInfo = {
        restaurantName,
        email,
        phone,
        alternatePhone,
        businessAddress: {
            street,
            area,
            city: city || 'Karachi',
            coordinates: lat && lng ? [parseFloat(lng), parseFloat(lat)] : undefined
        },
        cuisineTypes: cuisineTypes || [],
        businessRegistrationNumber,
        taxId,
        description
    };

    if (!application.completedSteps.includes(1)) {
        application.completedSteps.push(1);
    }
    application.currentStep = 2;

    await application.save();

    res.status(200).json({
        success: true,
        data: application,
        message: 'Step 1 saved successfully'
    });
});

// @desc    Save Step 2 - Documents
// @route   PUT /api/restaurant-application/step2
// @access  Private
exports.saveStep2 = asyncHandler(async (req, res, next) => {
    const { documents } = req.body;

    const application = await RestaurantApplication.findOne({ ownerId: req.user.id });

    if (!application) {
        return next(new ErrorResponse('Application not found', 404));
    }

    if (!['draft', 'rejected'].includes(application.status)) {
        return next(new ErrorResponse('Cannot edit application at this stage', 400));
    }

    // Update documents
    if (documents.businessCertificate) {
        application.documents.businessCertificate = {
            ...documents.businessCertificate,
            uploadedAt: new Date(),
            verified: false
        };
    }

    if (documents.ownerCnicFront) {
        application.documents.ownerCnicFront = {
            ...documents.ownerCnicFront,
            uploadedAt: new Date(),
            verified: false
        };
    }

    if (documents.ownerCnicBack) {
        application.documents.ownerCnicBack = {
            ...documents.ownerCnicBack,
            uploadedAt: new Date(),
            verified: false
        };
    }

    if (documents.menuDocument) {
        application.documents.menuDocument = {
            ...documents.menuDocument,
            uploadedAt: new Date()
        };
    }

    if (documents.additionalDocuments) {
        application.documents.additionalDocuments = documents.additionalDocuments.map(doc => ({
            ...doc,
            uploadedAt: new Date(),
            verified: false
        }));
    }

    if (!application.completedSteps.includes(2)) {
        application.completedSteps.push(2);
    }
    application.currentStep = 3;

    await application.save();

    res.status(200).json({
        success: true,
        data: application,
        message: 'Documents uploaded successfully'
    });
});

// @desc    Upload document to Cloudinary
// @route   POST /api/restaurant-application/upload-document
// @access  Private
exports.uploadDocument = asyncHandler(async (req, res, next) => {
    if (!req.file) {
        return next(new ErrorResponse('Please upload a file', 400));
    }

    const result = await cloudinary.uploader.upload(req.file.path, {
        folder: `FoodTiger/restaurant-applications/${req.user.id}`,
        resource_type: 'auto'
    });

    res.status(200).json({
        success: true,
        data: {
            url: result.secure_url,
            publicId: result.public_id,
            resourceType: result.resource_type
        }
    });
});

// @desc    Save Step 3 - Bank Details
// @route   PUT /api/restaurant-application/step3
// @access  Private
exports.saveStep3 = asyncHandler(async (req, res, next) => {
    const { accountTitle, accountNumber, bankName, iban, branchCode } = req.body;

    const application = await RestaurantApplication.findOne({ ownerId: req.user.id });

    if (!application) {
        return next(new ErrorResponse('Application not found', 404));
    }

    if (!['draft', 'rejected'].includes(application.status)) {
        return next(new ErrorResponse('Cannot edit application at this stage', 400));
    }

    application.bankDetails = {
        accountTitle,
        accountNumber,
        bankName,
        iban,
        branchCode
    };

    if (!application.completedSteps.includes(3)) {
        application.completedSteps.push(3);
    }
    application.currentStep = 4;

    await application.save();

    res.status(200).json({
        success: true,
        data: application,
        message: 'Bank details saved successfully'
    });
});

// @desc    Save Step 4 - Commercial Package
// @route   PUT /api/restaurant-application/step4
// @access  Private
exports.saveStep4 = asyncHandler(async (req, res, next) => {
    const { tier, eSignature, ipAddress } = req.body;

    const application = await RestaurantApplication.findOne({ ownerId: req.user.id });

    if (!application) {
        return next(new ErrorResponse('Application not found', 404));
    }

    if (!['draft', 'rejected'].includes(application.status)) {
        return next(new ErrorResponse('Cannot edit application at this stage', 400));
    }

    // Validate all previous steps are complete
    if (!application.completedSteps.includes(1) || 
        !application.completedSteps.includes(2) || 
        !application.completedSteps.includes(3)) {
        return next(new ErrorResponse('Please complete all previous steps first', 400));
    }

    const commission = RestaurantApplication.getCommissionForTier(tier);
    const features = RestaurantApplication.getFeaturesForTier(tier);

    application.commercialPackage = {
        tier,
        commission,
        features,
        agreedAt: new Date(),
        eSignature: {
            signatureData: eSignature,
            signedAt: new Date(),
            ipAddress: ipAddress || req.ip
        }
    };

    if (!application.completedSteps.includes(4)) {
        application.completedSteps.push(4);
    }

    await application.save();

    res.status(200).json({
        success: true,
        data: application,
        message: 'Package selected successfully'
    });
});

// @desc    Submit Application
// @route   POST /api/restaurant-application/submit
// @access  Private
exports.submitApplication = asyncHandler(async (req, res, next) => {
    const application = await RestaurantApplication.findOne({ ownerId: req.user.id })
        .populate('ownerId', 'name email');

    if (!application) {
        return next(new ErrorResponse('Application not found', 404));
    }

    if (application.status !== 'draft') {
        return next(new ErrorResponse('Application can only be submitted from draft status', 400));
    }

    // Validate all steps complete
    if (application.completedSteps.length < 4) {
        return next(new ErrorResponse('Please complete all steps before submitting', 400));
    }

    // Validate required documents
    if (!application.documents.businessCertificate?.url) {
        return next(new ErrorResponse('Business certificate is required', 400));
    }
    if (!application.documents.ownerCnicFront?.url || !application.documents.ownerCnicBack?.url) {
        return next(new ErrorResponse('Owner CNIC (both sides) is required', 400));
    }

    // Submit
    application.status = 'submitted';
    application.submittedAt = new Date();
    await application.save();

    // Send confirmation email
    await emailService.sendEmail({
        to: application.basicInfo.email,
        subject: 'Application Received - FoodTiger',
        template: 'restaurant-application-received',
        data: {
            restaurantName: application.basicInfo.restaurantName,
            applicationId: application._id,
            submittedAt: application.submittedAt
        }
    });

    // Record notification
    application.notifications.push({
        type: 'submission_received',
        sentAt: new Date(),
        email: application.basicInfo.email
    });
    await application.save();

    res.status(200).json({
        success: true,
        data: application,
        message: 'Application submitted successfully. We will review it within 2-3 business days.'
    });
});

// @desc    Get Application Status
// @route   GET /api/restaurant-application/status
// @access  Private
exports.getApplicationStatus = asyncHandler(async (req, res, next) => {
    const application = await RestaurantApplication.findOne({ ownerId: req.user.id })
        .select('status currentStep completedSteps submittedAt approvedAt rejectedAt review');

    if (!application) {
        return res.status(200).json({
            success: true,
            data: null,
            message: 'No application found'
        });
    }

    res.status(200).json({
        success: true,
        data: application
    });
});

// @desc    Resubmit Application (after rejection)
// @route   POST /api/restaurant-application/resubmit
// @access  Private
exports.resubmitApplication = asyncHandler(async (req, res, next) => {
    const application = await RestaurantApplication.findOne({ ownerId: req.user.id });

    if (!application) {
        return next(new ErrorResponse('Application not found', 404));
    }

    if (application.status !== 'rejected') {
        return next(new ErrorResponse('Only rejected applications can be resubmitted', 400));
    }

    // Reset status to draft
    application.status = 'draft';
    application.rejectedAt = null;
    application.review = undefined;

    await application.save();

    res.status(200).json({
        success: true,
        data: application,
        message: 'Application reopened for editing. Please update the required fields and resubmit.'
    });
});

// ============================================
// ADMIN ROUTES
// ============================================

// @desc    Get all pending applications (Admin)
// @route   GET /api/admin/restaurant-applications
// @access  Private (Admin)
exports.getPendingApplications = asyncHandler(async (req, res, next) => {
    const { status, page = 1, limit = 20 } = req.query;

    const query = {};
    if (status) {
        query.status = status;
    } else {
        // Default to show submitted and under_review
        query.status = { $in: ['submitted', 'under_review'] };
    }

    const applications = await RestaurantApplication.find(query)
        .populate('ownerId', 'name email phone avatar')
        .sort('-submittedAt')
        .skip((page - 1) * limit)
        .limit(parseInt(limit));

    const total = await RestaurantApplication.countDocuments(query);

    res.status(200).json({
        success: true,
        data: applications,
        pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            pages: Math.ceil(total / limit)
        }
    });
});

// @desc    Get application details (Admin)
// @route   GET /api/admin/restaurant-applications/:id
// @access  Private (Admin)
exports.getApplicationDetails = asyncHandler(async (req, res, next) => {
    const application = await RestaurantApplication.findById(req.params.id)
        .populate('ownerId', 'name email phone avatar createdAt')
        .populate('review.reviewedBy', 'name email');

    if (!application) {
        return next(new ErrorResponse('Application not found', 404));
    }

    res.status(200).json({
        success: true,
        data: application
    });
});

// @desc    Update application status to under review (Admin)
// @route   PUT /api/admin/restaurant-applications/:id/review
// @access  Private (Admin)
exports.startReview = asyncHandler(async (req, res, next) => {
    const application = await RestaurantApplication.findById(req.params.id);

    if (!application) {
        return next(new ErrorResponse('Application not found', 404));
    }

    if (application.status !== 'submitted') {
        return next(new ErrorResponse('Only submitted applications can be reviewed', 400));
    }

    application.status = 'under_review';
    await application.save();

    // Send email notification
    await emailService.sendEmail({
        to: application.basicInfo.email,
        subject: 'Application Under Review - FoodTiger',
        template: 'restaurant-application-review',
        data: {
            restaurantName: application.basicInfo.restaurantName
        }
    });

    application.notifications.push({
        type: 'under_review',
        sentAt: new Date(),
        email: application.basicInfo.email
    });
    await application.save();

    res.status(200).json({
        success: true,
        data: application,
        message: 'Application marked as under review'
    });
});

// @desc    Approve application (Admin)
// @route   PUT /api/admin/restaurant-applications/:id/approve
// @access  Private (Admin)
exports.approveApplication = asyncHandler(async (req, res, next) => {
    const { notes, commissionOverride } = req.body;

    const application = await RestaurantApplication.findById(req.params.id)
        .populate('ownerId');

    if (!application) {
        return next(new ErrorResponse('Application not found', 404));
    }

    if (!['submitted', 'under_review'].includes(application.status)) {
        return next(new ErrorResponse('Application cannot be approved at this stage', 400));
    }

    // Create Restaurant from application
    const restaurant = await Restaurant.create({
        ownerId: application.ownerId._id,
        name: application.basicInfo.restaurantName,
        email: application.basicInfo.email,
        phone: application.basicInfo.phone,
        address: {
            street: application.basicInfo.businessAddress.street,
            area: application.basicInfo.businessAddress.area,
            city: application.basicInfo.businessAddress.city,
            coordinates: application.basicInfo.businessAddress.coordinates
        },
        cuisine: application.basicInfo.cuisineTypes,
        description: application.basicInfo.description,
        registrationNumber: application.basicInfo.businessRegistrationNumber,
        documents: [
            {
                type: 'business_certificate',
                url: application.documents.businessCertificate?.url,
                verified: true
            },
            {
                type: 'owner_cnic_front',
                url: application.documents.ownerCnicFront?.url,
                verified: true
            },
            {
                type: 'owner_cnic_back',
                url: application.documents.ownerCnicBack?.url,
                verified: true
            }
        ],
        bankDetails: application.bankDetails,
        commissionTier: application.commercialPackage.tier,
        commission: commissionOverride || application.commercialPackage.commission,
        status: 'active',
        isOpen: true
    });

    // Update application
    application.status = 'approved';
    application.approvedAt = new Date();
    application.restaurantId = restaurant._id;
    application.review = {
        reviewedBy: req.user.id,
        reviewedAt: new Date(),
        notes,
        commissionOverride
    };

    await application.save();

    // Update user role to restaurant
    await User.findByIdAndUpdate(application.ownerId._id, {
        role: 'restaurant',
        restaurantId: restaurant._id
    });

    // Send approval email
    await emailService.sendEmail({
        to: application.basicInfo.email,
        subject: 'Congratulations! Your Restaurant is Approved - FoodTiger',
        template: 'restaurant-application-approved',
        data: {
            restaurantName: application.basicInfo.restaurantName,
            loginUrl: `${process.env.CLIENT_URL}/restaurant/login`,
            dashboardUrl: `${process.env.CLIENT_URL}/restaurant/dashboard`,
            commission: commissionOverride || application.commercialPackage.commission
        }
    });

    application.notifications.push({
        type: 'approved',
        sentAt: new Date(),
        email: application.basicInfo.email
    });
    await application.save();

    res.status(200).json({
        success: true,
        data: {
            application,
            restaurant
        },
        message: 'Application approved successfully'
    });
});

// @desc    Reject application (Admin)
// @route   PUT /api/admin/restaurant-applications/:id/reject
// @access  Private (Admin)
exports.rejectApplication = asyncHandler(async (req, res, next) => {
    const { reason, documentFeedback } = req.body;

    if (!reason) {
        return next(new ErrorResponse('Rejection reason is required', 400));
    }

    const application = await RestaurantApplication.findById(req.params.id);

    if (!application) {
        return next(new ErrorResponse('Application not found', 404));
    }

    if (!['submitted', 'under_review'].includes(application.status)) {
        return next(new ErrorResponse('Application cannot be rejected at this stage', 400));
    }

    application.status = 'rejected';
    application.rejectedAt = new Date();
    application.review = {
        reviewedBy: req.user.id,
        reviewedAt: new Date(),
        rejectionReason: reason,
        documentFeedback: documentFeedback || []
    };

    await application.save();

    // Send rejection email
    await emailService.sendEmail({
        to: application.basicInfo.email,
        subject: 'Application Update - FoodTiger',
        template: 'restaurant-application-rejected',
        data: {
            restaurantName: application.basicInfo.restaurantName,
            reason,
            documentFeedback,
            resubmitUrl: `${process.env.CLIENT_URL}/restaurant/register`
        }
    });

    application.notifications.push({
        type: 'rejected',
        sentAt: new Date(),
        email: application.basicInfo.email
    });
    await application.save();

    res.status(200).json({
        success: true,
        data: application,
        message: 'Application rejected'
    });
});

// @desc    Request document clarification (Admin)
// @route   POST /api/admin/restaurant-applications/:id/request-document
// @access  Private (Admin)
exports.requestDocumentClarification = asyncHandler(async (req, res, next) => {
    const { document, message } = req.body;

    const application = await RestaurantApplication.findById(req.params.id);

    if (!application) {
        return next(new ErrorResponse('Application not found', 404));
    }

    // Add document feedback
    if (!application.review) {
        application.review = {};
    }
    if (!application.review.documentFeedback) {
        application.review.documentFeedback = [];
    }

    application.review.documentFeedback.push({
        document,
        issue: message,
        action: 'resubmit'
    });

    await application.save();

    // Send email
    await emailService.sendEmail({
        to: application.basicInfo.email,
        subject: 'Document Clarification Required - FoodTiger',
        template: 'restaurant-document-request',
        data: {
            restaurantName: application.basicInfo.restaurantName,
            document,
            message,
            applicationUrl: `${process.env.CLIENT_URL}/restaurant/register`
        }
    });

    application.notifications.push({
        type: 'document_request',
        sentAt: new Date(),
        email: application.basicInfo.email
    });
    await application.save();

    res.status(200).json({
        success: true,
        message: 'Document clarification request sent'
    });
});

module.exports = exports;
