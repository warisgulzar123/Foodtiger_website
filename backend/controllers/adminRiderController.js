const User = require('../models/User');
const RiderProfile = require('../models/RiderProfile');
const ErrorResponse = require('../utils/ErrorResponse');
const asyncHandler = require('../middleware/asyncHandler');
const admin = require('../config/firebase');

// Helper function to send push notification
const sendPushNotification = async (fcmToken, title, body, data = {}) => {
    if (!fcmToken) return;
    
    try {
        const message = {
            notification: { title, body },
            data: { ...data, click_action: 'FLUTTER_NOTIFICATION_CLICK' },
            token: fcmToken
        };
        
        await admin.messaging().send(message);
        console.log('Push notification sent successfully');
    } catch (error) {
        console.error('Error sending push notification:', error.message);
    }
};

// @desc    Get Riders with filtering
// @route   GET /api/admin/riders
// @access  Private/Admin
exports.getRiders = asyncHandler(async (req, res, next) => {
    const { status, applicationStatus, page = 1, limit = 20 } = req.query;
    
    let query = { role: 'rider' };
    if (status) query.status = status;

    const skip = (page - 1) * limit;
    
    const riders = await User.find(query)
        .select('-password -__v')
        .skip(skip)
        .limit(parseInt(limit))
        .sort('-createdAt');

    // Get rider profiles for additional info
    const userIds = riders.map(r => r._id);
    const profiles = await RiderProfile.find({ userId: { $in: userIds } });

    // Merge data
    const ridersWithProfiles = riders.map(rider => {
        const profile = profiles.find(p => p.userId.toString() === rider._id.toString());
        return {
            ...rider.toObject(),
            profile: profile || null,
            applicationStatus: profile?.applicationStatus || 'draft',
            documentsSubmitted: !!profile?.documents?.submittedAt
        };
    });

    const total = await User.countDocuments(query);

    res.status(200).json({
        success: true,
        count: riders.length,
        pagination: { 
            page: parseInt(page), 
            limit: parseInt(limit), 
            total, 
            pages: Math.ceil(total / limit) 
        },
        data: ridersWithProfiles
    });
});

// @desc    Get pending riders for verification
// @route   GET /api/admin/riders/pending
// @access  Private/Admin
exports.getPendingRiders = asyncHandler(async (req, res, next) => {
    console.log('📋 Fetching pending riders...');
    
    // Get ONLY riders with pending or pending_verification status
    const allRiders = await User.find({ 
        role: 'rider',
        status: { $in: ['pending', 'pending_verification'] }
    }).select('-password -__v').lean();

    console.log(`✅ Found ${allRiders.length} pending riders`);
    console.log('📊 Rider statuses:', allRiders.map(r => ({ name: r.name, status: r.status })));

    // Get all profiles for these riders
    const userIds = allRiders.map(r => r._id);
    const profiles = await RiderProfile.find({ 
        userId: { $in: userIds } 
    }).lean();

    // Create a map for quick profile lookup
    const profileMap = new Map();
    profiles.forEach(p => {
        profileMap.set(p.userId.toString(), p);
    });

    // Process riders and determine category
    const ridersWithProfiles = allRiders.map(user => {
        const profile = profileMap.get(user._id.toString());
        
        // Debug log for documents
        console.log(`📁 Documents for ${user.name}:`, profile?.documents ? 'Found' : 'Not found');
        
        // Determine category based on documents and status
        let category = 'pending_registration';
        const hasLicense = profile?.documents?.licenseImage?.url || profile?.documents?.licenseFront?.url;
        const hasCnicFront = profile?.documents?.cnicFront?.url;
        const hasCnicBack = profile?.documents?.cnicBack?.url;
        const hasVehicle = profile?.documents?.vehicleImage?.url || profile?.documents?.vehicleReg?.url;
        const hasAllDocs = hasLicense && hasCnicFront && hasCnicBack && hasVehicle;
        
        if (user.status === 'pending_verification') {
            category = 'under_review';
        } else if (hasAllDocs) {
            category = 'pending_verification';
        } else if (profile?.documents?.submittedAt) {
            category = 'pending_verification';
        }
        
        return {
            id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            status: user.status,
            createdAt: user.createdAt,
            category,
            vehicleInfo: {
                type: profile?.vehicleInfo?.type || 'Not specified',
                model: profile?.vehicleInfo?.model || 'N/A',
                registrationNumber: profile?.vehicleInfo?.registrationNumber || 'N/A'
            },
            // Return complete documents with direct URLs
            documents: {
                licenseImage: profile?.documents?.licenseImage?.url || null,
                licenseFront: profile?.documents?.licenseFront?.url || null,
                licenseBack: profile?.documents?.licenseBack?.url || null,
                cnicFront: profile?.documents?.cnicFront?.url || null,
                cnicBack: profile?.documents?.cnicBack?.url || null,
                vehicleImage: profile?.documents?.vehicleImage?.url || null,
                vehicleReg: profile?.documents?.vehicleReg?.url || null,
                profilePhoto: profile?.documents?.profilePhoto?.url || null
            },
            profile: profile || {},
            hasDocuments: !!(hasLicense || hasCnicFront || hasVehicle)
        };
    });

    // Remove duplicates by ID
    const uniqueRiders = Array.from(
        new Map(ridersWithProfiles.map(r => [r.id.toString(), r])).values()
    );

    // Group by category
    const grouped = {
        pending_registration: uniqueRiders.filter(r => r.category === 'pending_registration'),
        pending_verification: uniqueRiders.filter(r => r.category === 'pending_verification'),
        under_review: uniqueRiders.filter(r => r.category === 'under_review')
    };

    res.status(200).json({
        success: true,
        data: grouped,
        counts: {
            pending_registration: grouped.pending_registration.length,
            pending_verification: grouped.pending_verification.length,
            under_review: grouped.under_review.length,
            total: uniqueRiders.length
        }
    });
});

// @desc    Get Rider Documents for verification
// @route   GET /api/admin/riders/:id/documents
// @access  Private/Admin
exports.getRiderDocuments = asyncHandler(async (req, res, next) => {
    const user = await User.findById(req.params.id).select('-password');
    
    if (!user || user.role !== 'rider') {
        return next(new ErrorResponse('Rider not found', 404));
    }

    const profile = await RiderProfile.findOne({ userId: req.params.id });

    if (!profile) {
        return next(new ErrorResponse('Rider profile not found', 404));
    }

    res.status(200).json({
        success: true,
        data: {
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                status: user.status,
                createdAt: user.createdAt
            },
            personalInfo: profile.personalInfo,
            vehicleInfo: profile.vehicleInfo,
            documents: {
                licenseNumber: profile.documents?.licenseNumber,
                licenseImage: profile.documents?.licenseImage,
                cnicFront: profile.documents?.cnicFront,
                cnicBack: profile.documents?.cnicBack,
                vehicleImage: profile.documents?.vehicleImage,
                profilePhoto: profile.documents?.profilePhoto,
                submittedAt: profile.documents?.submittedAt,
                isVerified: profile.documents?.isVerified
            },
            bankDetails: profile.bankDetails,
            applicationStatus: profile.applicationStatus,
            review: profile.review
        }
    });
});

// @desc    Approve Rider
// @route   PUT /api/admin/riders/:id/approve
// @access  Private/Admin
exports.approveRider = asyncHandler(async (req, res, next) => {
    const { notes } = req.body;
    const riderId = req.params.id;

    console.log(`✅ APPROVING RIDER: ${riderId}`);

    const user = await User.findById(riderId);
    if (!user || user.role !== 'rider') {
        return next(new ErrorResponse('Rider not found', 404));
    }

    console.log(`📊 Current status: ${user.status} → Changing to: active`);

    const profile = await RiderProfile.findOne({ userId: riderId });
    if (!profile) {
        return next(new ErrorResponse('Rider profile not found', 404));
    }

    // Update user status to ACTIVE
    user.status = 'active';
    user.statusReason = undefined;
    user.isApproved = true;
    user.verifiedAt = new Date();
    user.verifiedBy = req.user._id;
    await user.save();

    console.log(`✅ User status updated to: ${user.status}`);

    // Update profile
    profile.applicationStatus = 'approved';
    profile.documents.isVerified = true;
    profile.documents.verifiedBy = req.user._id;
    profile.documents.verifiedAt = new Date();
    profile.review = {
        reviewedBy: req.user._id,
        reviewedAt: new Date(),
        notes
    };
    profile.status.isActive = true;
    await profile.save();

    // Send push notification to rider
    await sendPushNotification(
        profile.fcmToken,
        'Congratulations! You\'re Approved',
        'Your rider application has been approved. You can now start accepting orders!',
        { type: 'approval', status: 'active' }
    );

    console.log('✅ RIDER_APPROVED:', riderId, '- Status is now ACTIVE');

    // Get updated stats
    const stats = await getRiderStats();

    res.status(200).json({
        success: true,
        message: 'Rider approved successfully',
        data: {
            user: {
                id: user._id,
                name: user.name,
                status: user.status
            }
        },
        stats
    });
});

// @desc    Reject Rider
// @route   PUT /api/admin/riders/:id/reject
// @access  Private/Admin
exports.rejectRider = asyncHandler(async (req, res, next) => {
    const { reason, notes } = req.body;
    const riderId = req.params.id;

    console.log(`❌ REJECTING RIDER: ${riderId} - Reason: ${reason}`);

    if (!reason) {
        return next(new ErrorResponse('Rejection reason is required', 400));
    }

    const user = await User.findById(riderId);
    if (!user || user.role !== 'rider') {
        return next(new ErrorResponse('Rider not found', 404));
    }

    console.log(`📊 Current status: ${user.status} → Changing to: rejected`);

    const profile = await RiderProfile.findOne({ userId: riderId });
    if (!profile) {
        return next(new ErrorResponse('Rider profile not found', 404));
    }

    // Update user status to REJECTED
    user.status = 'rejected';
    user.statusReason = reason;
    user.rejectedAt = new Date();
    user.rejectedBy = req.user._id;
    await user.save();

    console.log(`✅ User status updated to: ${user.status}`);

    // Update profile
    profile.applicationStatus = 'rejected';
    profile.review = {
        reviewedBy: req.user._id,
        reviewedAt: new Date(),
        notes,
        rejectionReason: reason
    };
    await profile.save();

    // Send push notification to rider
    await sendPushNotification(
        profile.fcmToken,
        'Application Update',
        `Your application was not approved. Reason: ${reason}`,
        { type: 'rejection', status: 'rejected' }
    );

    console.log('❌ RIDER_REJECTED:', riderId, '- Status is now REJECTED');

    // Get updated stats
    const stats = await getRiderStats();

    res.status(200).json({
        success: true,
        message: 'Rider rejected',
        data: {
            user: {
                id: user._id,
                name: user.name,
                status: user.status
            }
        },
        stats
    });
});

// Helper function to get rider stats
async function getRiderStats() {
    const stats = await User.aggregate([
        { $match: { role: 'rider' } },
        { $group: {
            _id: '$status',
            count: { $sum: 1 }
        }}
    ]);
    
    return {
        pending: stats.find(s => s._id === 'pending')?.count || 0,
        pending_verification: stats.find(s => s._id === 'pending_verification')?.count || 0,
        active: stats.find(s => s._id === 'active')?.count || 0,
        rejected: stats.find(s => s._id === 'rejected')?.count || 0
    };
}

// @desc    Get verified riders (approved)
// @route   GET /api/admin/riders/verified
// @access  Private/Admin
exports.getVerifiedRiders = asyncHandler(async (req, res, next) => {
    const { page = 1, limit = 20, search } = req.query;
    const skip = (page - 1) * limit;

    console.log('📋 Fetching verified riders...');

    // Build query
    const query = { 
        role: 'rider',
        status: 'active'
    };

    // Add search functionality
    if (search) {
        query.$or = [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
            { phone: { $regex: search, $options: 'i' } }
        ];
    }

    // Get verified riders with pagination
    const riders = await User.find(query)
        .select('-password')
        .skip(skip)
        .limit(parseInt(limit))
        .sort({ verifiedAt: -1 });

    console.log(`✅ Found ${riders.length} verified riders with status 'active'`);

    // Get total count
    const total = await User.countDocuments(query);

    // Get rider profiles
    const userIds = riders.map(r => r._id);
    const profiles = await RiderProfile.find({ userId: { $in: userIds } }).lean();
    const profileMap = new Map(profiles.map(p => [p.userId.toString(), p]));

    const ridersWithProfiles = riders.map(user => {
        const profile = profileMap.get(user._id.toString());
        console.log(`📋 Rider ${user.name}: profile=${profile ? 'found' : 'NOT FOUND'}, status=${user.status}`);
        return {
            id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            status: user.status,
            verifiedAt: user.verifiedAt,
            verifiedBy: user.verifiedBy,
            profile: profile || {},
            vehicleInfo: {
                type: profile?.vehicleInfo?.type || 'N/A',
                model: profile?.vehicleInfo?.model || 'N/A',
                registrationNumber: profile?.vehicleInfo?.registrationNumber || 'N/A'
            },
            // Return complete documents with URLs - matching schema field names
            documents: {
                licenseImage: profile?.documents?.licenseImage?.url || null,
                licenseFront: profile?.documents?.licenseFront?.url || null,
                licenseBack: profile?.documents?.licenseBack?.url || null,
                cnicFront: profile?.documents?.cnicFront?.url || null,
                cnicBack: profile?.documents?.cnicBack?.url || null,
                vehicleImage: profile?.documents?.riderWithVehicle?.url || null,
                vehicleReg: profile?.documents?.vehicleReg?.url || null,
                profilePhoto: profile?.documents?.profilePhoto?.url || null
            },
            bankDetails: profile?.bankDetails || {}
        };
    });

    console.log(`📊 Returning ${ridersWithProfiles.length} riders to frontend`);

    res.status(200).json({
        success: true,
        data: ridersWithProfiles,
        pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            pages: Math.ceil(total / limit)
        }
    });
});

// @desc    Get rejected riders
// @route   GET /api/admin/riders/rejected
// @access  Private/Admin
exports.getRejectedRiders = asyncHandler(async (req, res, next) => {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const rejectedRiders = await User.find({ 
        role: 'rider', 
        status: 'rejected' 
    })
        .select('-password')
        .sort({ rejectedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

    const total = await User.countDocuments({ role: 'rider', status: 'rejected' });

    // Get profiles
    const userIds = rejectedRiders.map(r => r._id);
    const profiles = await RiderProfile.find({ userId: { $in: userIds } }).lean();
    const profileMap = new Map(profiles.map(p => [p.userId.toString(), p]));

    const ridersWithProfiles = rejectedRiders.map(user => {
        const profile = profileMap.get(user._id.toString());
        return {
            id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            status: user.status,
            rejectedAt: user.rejectedAt,
            rejectedBy: user.rejectedBy,
            statusReason: user.statusReason,
            profile: profile || {}
        };
    });

    res.status(200).json({
        success: true,
        data: ridersWithProfiles,
        pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            pages: Math.ceil(total / limit)
        }
    });
});

// @desc    Suspend Rider
// @route   PUT /api/admin/riders/:id/suspend
// @access  Private/Admin
exports.suspendRider = asyncHandler(async (req, res, next) => {
    const { reason } = req.body;
    const riderId = req.params.id;

    if (!reason) {
        return next(new ErrorResponse('Suspension reason is required', 400));
    }

    const user = await User.findById(riderId);
    if (!user || user.role !== 'rider') {
        return next(new ErrorResponse('Rider not found', 404));
    }

    const profile = await RiderProfile.findOne({ userId: riderId });

    user.status = 'suspended';
    user.statusReason = reason;
    user.isActive = false;
    await user.save();

    if (profile) {
        profile.status.isActive = false;
        profile.status.isOnline = false;
        await profile.save();
    }

    res.status(200).json({
        success: true,
        message: 'Rider suspended successfully',
        data: {
            id: user._id,
            status: user.status,
            statusReason: user.statusReason
        }
    });
});

// @desc    Reactivate Rider
// @route   PUT /api/admin/riders/:id/reactivate
// @access  Private/Admin
exports.reactivateRider = asyncHandler(async (req, res, next) => {
    const riderId = req.params.id;

    const user = await User.findById(riderId);
    if (!user || user.role !== 'rider') {
        return next(new ErrorResponse('Rider not found', 404));
    }

    const profile = await RiderProfile.findOne({ userId: riderId });

    user.status = 'active';
    user.statusReason = undefined;
    user.isActive = true;
    await user.save();

    if (profile) {
        profile.status.isActive = true;
        await profile.save();
    }

    res.status(200).json({
        success: true,
        message: 'Rider reactivated successfully',
        data: {
            id: user._id,
            status: user.status
        }
    });
});

// @desc    Update Rider Status
// @route   PUT /api/admin/riders/:id/status
// @access  Private/Admin
exports.updateRiderStatus = asyncHandler(async (req, res, next) => {
    const { status, reason } = req.body;
    const riderId = req.params.id;

    const user = await User.findById(riderId);
    if (!user || user.role !== 'rider') {
        return next(new ErrorResponse('Rider not found', 404));
    }

    const validStatuses = ['pending', 'pending_verification', 'active', 'rejected', 'suspended'];
    if (!validStatuses.includes(status)) {
        return next(new ErrorResponse('Invalid status', 400));
    }

    user.status = status;
    user.statusReason = reason;
    
    if (status === 'active') {
        user.isActive = true;
    } else if (status === 'suspended' || status === 'rejected') {
        user.isActive = false;
    }
    
    await user.save();

    res.status(200).json({
        success: true,
        data: user
    });
});

// @desc    Get Rider Statistics
// @route   GET /api/admin/riders/:id/stats
// @access  Private/Admin
exports.getRiderStats = asyncHandler(async (req, res, next) => {
    const profile = await RiderProfile.findOne({ userId: req.params.id });

    if (!profile) {
        return next(new ErrorResponse('Rider profile not found', 404));
    }

    res.status(200).json({
        success: true,
        data: {
            stats: profile.stats,
            ratings: profile.ratings,
            earnings: profile.earnings,
            withdrawals: profile.withdrawals
        }
    });
});
