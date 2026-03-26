const User = require('../models/User');
const RiderProfile = require('../models/RiderProfile');
const ErrorResponse = require('../utils/ErrorResponse');
const asyncHandler = require('../middleware/asyncHandler');
const cloudinary = require('../config/cloudinary');

// @desc    Step 1: Register rider basic info
// @route   POST /api/rider/register/step1
// @access  Public
exports.registerStep1 = asyncHandler(async (req, res, next) => {
    const { name, email, phone, password } = req.body;

    // Check if user exists
    const existingUser = await User.findOne({ $or: [{ email }, { phone }] });
    if (existingUser) {
        return next(new ErrorResponse('User already exists with this email or phone', 400));
    }

    // Create user with pending status
    const user = await User.create({
        name,
        email,
        phone,
        password,
        role: 'rider',
        status: 'pending'
    });

    // Generate OTP for phone verification
    const otp = user.generateOTP();
    await user.save({ validateBeforeSave: false });

    // TODO: Send OTP via SMS (Twilio/Msg91)
    console.log(`OTP for ${phone}: ${otp}`);

    const token = user.getSignedJwtToken();

    res.status(201).json({
        success: true,
        message: 'Step 1 completed. Please verify your phone number.',
        data: {
            userId: user._id,
            step: 1,
            nextStep: 'verify-phone'
        },
        token
    });
});

// @desc    Verify phone OTP
// @route   POST /api/rider/register/verify-phone
// @access  Private
exports.verifyPhone = asyncHandler(async (req, res, next) => {
    const { otp } = req.body;
    const user = req.user;

    if (!user.verifyOTP(otp)) {
        return next(new ErrorResponse('Invalid or expired OTP', 400));
    }

    user.isVerified = true;
    user.otp = undefined;
    user.otpExpire = undefined;
    await user.save();

    res.status(200).json({
        success: true,
        message: 'Phone verified successfully',
        data: {
            step: 1,
            completed: true,
            nextStep: 'step2-documents'
        }
    });
});

// @desc    Resend OTP
// @route   POST /api/rider/register/resend-otp
// @access  Private
exports.resendOTP = asyncHandler(async (req, res, next) => {
    const user = req.user;

    if (user.isVerified) {
        return next(new ErrorResponse('Phone already verified', 400));
    }

    const otp = user.generateOTP();
    await user.save({ validateBeforeSave: false });

    // TODO: Send OTP via SMS
    console.log(`Resent OTP for ${user.phone}: ${otp}`);

    res.status(200).json({
        success: true,
        message: 'OTP sent successfully'
    });
});

// @desc    Step 2: Upload documents
// @route   POST /api/rider/register/step2
// @access  Private
exports.registerStep2 = asyncHandler(async (req, res, next) => {
    const userId = req.user._id;
    const { 
        fullName, 
        phone, 
        alternatePhone,
        dateOfBirth,
        cnic,
        address,
        emergencyContact,
        vehicleType,
        vehicleModel,
        vehicleColor,
        registrationNumber,
        licenseNumber
    } = req.body;

    // Check if files were uploaded
    if (!req.files || Object.keys(req.files).length < 4) {
        return next(new ErrorResponse('Please upload all required documents: license, cnicFront, cnicBack, vehicleImage', 400));
    }

    // Create or update rider profile
    let riderProfile = await RiderProfile.findOne({ userId });

    if (!riderProfile) {
        riderProfile = new RiderProfile({ userId });
    }

    // Update personal info
    riderProfile.personalInfo = {
        fullName,
        phone,
        alternatePhone,
        dateOfBirth,
        cnic,
        address,
        emergencyContact
    };

    // Update vehicle info
    riderProfile.vehicleInfo = {
        type: vehicleType,
        model: vehicleModel,
        color: vehicleColor,
        registrationNumber
    };

    // Update documents with uploaded files
    riderProfile.documents = {
        licenseNumber,
        licenseImage: {
            url: req.files.license?.[0]?.path || req.files.license?.path,
            publicId: req.files.license?.[0]?.filename || req.files.license?.filename,
            uploadedAt: new Date()
        },
        cnicFront: {
            url: req.files.cnicFront?.[0]?.path || req.files.cnicFront?.path,
            publicId: req.files.cnicFront?.[0]?.filename || req.files.cnicFront?.filename,
            uploadedAt: new Date()
        },
        cnicBack: {
            url: req.files.cnicBack?.[0]?.path || req.files.cnicBack?.path,
            publicId: req.files.cnicBack?.[0]?.filename || req.files.cnicBack?.filename,
            uploadedAt: new Date()
        },
        vehicleImage: {
            url: req.files.vehicleImage?.[0]?.path || req.files.vehicleImage?.path,
            publicId: req.files.vehicleImage?.[0]?.filename || req.files.vehicleImage?.filename,
            uploadedAt: new Date()
        },
        profilePhoto: req.files.profilePhoto ? {
            url: req.files.profilePhoto?.[0]?.path || req.files.profilePhoto?.path,
            publicId: req.files.profilePhoto?.[0]?.filename || req.files.profilePhoto?.filename,
            uploadedAt: new Date()
        } : undefined,
        submittedAt: new Date()
    };

    riderProfile.applicationStatus = 'submitted';
    await riderProfile.save();

    // Update user status
    await User.findByIdAndUpdate(userId, { 
        status: 'pending_verification',
        'riderInfo.vehicleType': vehicleType,
        'riderInfo.vehicleNumber': registrationNumber,
        'riderInfo.cnicNumber': cnic
    });

    res.status(200).json({
        success: true,
        message: 'Documents uploaded successfully. Please complete bank details.',
        data: {
            step: 2,
            completed: true,
            nextStep: 'step3-bank-details',
            profileId: riderProfile._id
        }
    });
});

// @desc    Step 3: Bank details
// @route   POST /api/rider/register/step3
// @access  Private
exports.registerStep3 = asyncHandler(async (req, res, next) => {
    const userId = req.user._id;
    const {
        preferredMethod,
        accountTitle,
        accountNumber,
        bankName,
        iban,
        jazzCashNumber,
        easyPaisaNumber
    } = req.body;

    const riderProfile = await RiderProfile.findOne({ userId });

    if (!riderProfile) {
        return next(new ErrorResponse('Please complete step 2 first', 400));
    }

    // Update bank details
    riderProfile.bankDetails = {
        accountTitle,
        accountNumber,
        bankName,
        iban,
        jazzCashNumber,
        easyPaisaNumber,
        preferredMethod
    };

    // Update user bank details as well
    await User.findByIdAndUpdate(userId, {
        'riderInfo.bankDetails': {
            paymentMethod: preferredMethod === 'bank' ? 'Bank' : 
                          preferredMethod === 'jazzcash' ? 'JazzCash' : 'EasyPaisa',
            accountTitle,
            accountNumber: preferredMethod === 'bank' ? accountNumber :
                          preferredMethod === 'jazzcash' ? jazzCashNumber : easyPaisaNumber,
            bankName
        }
    });

    riderProfile.applicationStatus = 'under_review';
    await riderProfile.save();

    res.status(200).json({
        success: true,
        message: 'Registration completed! Your application is under review.',
        data: {
            step: 3,
            completed: true,
            applicationStatus: 'under_review',
            message: 'You will be notified once your application is approved.'
        }
    });
});

// @desc    Get registration progress
// @route   GET /api/rider/register/progress
// @access  Private
exports.getRegistrationProgress = asyncHandler(async (req, res, next) => {
    const userId = req.user._id;

    const riderProfile = await RiderProfile.findOne({ userId });

    const progress = {
        step1: {
            completed: req.user.isVerified,
            name: req.user.name,
            email: req.user.email,
            phone: req.user.phone
        },
        step2: {
            completed: !!riderProfile?.documents?.submittedAt,
            hasDocuments: !!riderProfile?.documents?.licenseImage?.url
        },
        step3: {
            completed: !!riderProfile?.bankDetails?.preferredMethod
        },
        currentStep: 1,
        applicationStatus: riderProfile?.applicationStatus || 'draft',
        userStatus: req.user.status
    };

    if (req.user.isVerified) progress.currentStep = 2;
    if (riderProfile?.documents?.submittedAt) progress.currentStep = 3;
    if (riderProfile?.bankDetails?.preferredMethod) progress.currentStep = 'completed';

    res.status(200).json({
        success: true,
        data: progress
    });
});

// @desc    Get rider profile
// @route   GET /api/rider/full-profile
// @access  Private (Rider)
exports.getRiderProfile = asyncHandler(async (req, res, next) => {
    console.log('📋 Fetching full profile for user:', req.user._id);
    
    const riderProfile = await RiderProfile.findOne({ userId: req.user._id })
        .populate('userId', 'name email phone avatar status statusReason');

    if (!riderProfile) {
        return next(new ErrorResponse('Profile not found', 404));
    }

    const user = riderProfile.userId;

    // Prepare response with document URLs directly
    const responseData = {
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            avatar: user.avatar,
            status: user.status,
            statusReason: user.statusReason
        },
        personalInfo: {
            fullName: riderProfile.personalInfo?.fullName || user.name || '',
            phone: riderProfile.personalInfo?.phone || user.phone || '',
            email: riderProfile.personalInfo?.email || user.email || '',
            dateOfBirth: riderProfile.personalInfo?.dateOfBirth || '',
            cnic: riderProfile.personalInfo?.cnic || '',
            address: riderProfile.personalInfo?.address || { street: '', city: 'Karachi', area: '' },
            emergencyContact: riderProfile.personalInfo?.emergencyContact || { name: '', phone: '', relation: '' }
        },
        vehicleInfo: riderProfile.vehicleInfo || {},
        // Return document URLs directly (not nested objects)
        documents: {
            licenseImage: riderProfile.documents?.licenseImage?.url || null,
            licenseFront: riderProfile.documents?.licenseFront?.url || null,
            licenseBack: riderProfile.documents?.licenseBack?.url || null,
            cnicFront: riderProfile.documents?.cnicFront?.url || null,
            cnicBack: riderProfile.documents?.cnicBack?.url || null,
            vehicleImage: riderProfile.documents?.riderWithVehicle?.url || riderProfile.documents?.vehicleImage?.url || null,
            vehicleReg: riderProfile.documents?.vehicleReg?.url || null,
            profilePhoto: riderProfile.documents?.profilePhoto?.url || null,
            isVerified: riderProfile.documents?.isVerified || false
        },
        bankDetails: riderProfile.bankDetails || {},
        stats: riderProfile.stats || {},
        status: riderProfile.status || {},
        applicationStatus: riderProfile.applicationStatus || 'draft',
        createdAt: riderProfile.createdAt
    };

    console.log('📄 Documents found:', Object.keys(responseData.documents).filter(k => responseData.documents[k]));

    res.status(200).json({
        success: true,
        data: responseData
    });
});

// @desc    Update rider profile
// @route   PUT /api/rider/profile
// @access  Private (Rider)
exports.updateRiderProfile = asyncHandler(async (req, res, next) => {
    const userId = req.user._id;
    const { personalInfo, vehicleInfo, bankDetails } = req.body;

    const riderProfile = await RiderProfile.findOne({ userId });

    if (!riderProfile) {
        return next(new ErrorResponse('Profile not found', 404));
    }

    if (personalInfo) riderProfile.personalInfo = { ...riderProfile.personalInfo, ...personalInfo };
    if (vehicleInfo) riderProfile.vehicleInfo = { ...riderProfile.vehicleInfo, ...vehicleInfo };
    if (bankDetails) riderProfile.bankDetails = { ...riderProfile.bankDetails, ...bankDetails };

    // Check if all required documents are uploaded
    const hasAllDocuments = riderProfile.documents?.licenseImage?.url &&
                           riderProfile.documents?.cnicFront?.url &&
                           riderProfile.documents?.cnicBack?.url &&
                           riderProfile.documents?.vehicleImage?.url;

    // If documents uploaded and vehicle/bank details complete, update status
    if (hasAllDocuments && riderProfile.vehicleInfo?.type && riderProfile.bankDetails?.bankName) {
        riderProfile.applicationStatus = 'submitted';
        await User.findByIdAndUpdate(userId, { status: 'pending_verification' });
        console.log('RIDER_STATUS_UPDATED: User', userId, 'now pending_verification');
    }

    await riderProfile.save();

    res.status(200).json({
        success: true,
        message: 'Profile updated successfully',
        data: riderProfile
    });
});

// @desc    Upload additional document
// @route   POST /api/rider/documents/:docType
// @access  Private (Rider)
exports.uploadDocument = asyncHandler(async (req, res, next) => {
    const { docType } = req.params;
    const userId = req.user._id;

    console.log('📤 UPLOAD DOCUMENT - Type:', docType, 'User:', userId);

    if (!req.file) {
        console.log('❌ No file in request');
        return next(new ErrorResponse('Please upload a file', 400));
    }

    console.log('📁 File received:', req.file.originalname, 'Size:', req.file.size, 'bytes');

    const validDocTypes = [
        'licenseFront', 'licenseBack', 'licenseImage',
        'cnicFront', 'cnicBack', 
        'vehicleReg', 'vehicleImage', 
        'riderWithVehicle', 'profilePhoto'
    ];
    if (!validDocTypes.includes(docType)) {
        return next(new ErrorResponse('Invalid document type', 400));
    }

    const riderProfile = await RiderProfile.findOne({ userId });
    if (!riderProfile) {
        return next(new ErrorResponse('Profile not found', 404));
    }

    // Map frontend doc types to schema fields
    const docTypeMapping = {
        'licenseFront': 'licenseImage',
        'licenseBack': 'licenseBack',
        'licenseImage': 'licenseImage',
        'cnicFront': 'cnicFront',
        'cnicBack': 'cnicBack',
        'vehicleReg': 'vehicleReg',
        'vehicleImage': 'vehicleImage',
        'riderWithVehicle': 'riderWithVehicle',
        'profilePhoto': 'profilePhoto'
    };

    const schemaField = docTypeMapping[docType] || docType;

    // Delete old document from Cloudinary if exists
    if (riderProfile.documents[schemaField]?.publicId) {
        try {
            await cloudinary.uploader.destroy(riderProfile.documents[schemaField].publicId);
            console.log('🗑️ Old document deleted from Cloudinary');
        } catch (err) {
            console.log('Could not delete old document:', err.message);
        }
    }

    // Upload to Cloudinary from memory buffer
    console.log('⬆️ Uploading to Cloudinary...');
    const uploadResult = await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: `foodtiger/riders/${userId}/documents`,
                resource_type: 'image',
            },
            (error, result) => {
                if (error) {
                    console.error('❌ Cloudinary upload error:', error);
                    reject(error);
                } else {
                    resolve(result);
                }
            }
        );
        uploadStream.end(req.file.buffer);
    });

    console.log('✅ Cloudinary upload successful:', uploadResult.secure_url);

    // Save to profile
    riderProfile.documents[schemaField] = {
        url: uploadResult.secure_url,
        publicId: uploadResult.public_id,
        uploadedAt: new Date()
    };

    await riderProfile.save();
    console.log('✅ Document saved to database:', schemaField);

    res.status(200).json({
        success: true,
        message: 'Document uploaded successfully',
        data: {
            docType,
            schemaField,
            url: uploadResult.secure_url,
            allDocumentsUploaded: !!(riderProfile.documents?.licenseImage?.url &&
                                    riderProfile.documents?.cnicFront?.url &&
                                    riderProfile.documents?.cnicBack?.url &&
                                    riderProfile.documents?.vehicleImage?.url)
        }
    });
});

// @desc    Submit rider application for review
// @route   POST /api/rider/submit-for-review
// @access  Private (rider only)
exports.submitForReview = asyncHandler(async (req, res, next) => {
    const userId = req.user.id;

    console.log('📝 SUBMIT FOR REVIEW - User:', userId);

    const riderProfile = await RiderProfile.findOne({ userId });
    if (!riderProfile) {
        console.log('❌ No profile found for user:', userId);
        return next(new ErrorResponse('Rider profile not found', 404));
    }

    // DEBUG: Log all profile data
    console.log('📋 Profile Data Check:');
    console.log('- licenseImage:', riderProfile.documents?.licenseImage?.url ? '✅' : '❌');
    console.log('- licenseFront:', riderProfile.documents?.licenseFront?.url ? '✅' : '❌');
    console.log('- licenseBack:', riderProfile.documents?.licenseBack?.url ? '✅' : '❌');
    console.log('- cnicFront:', riderProfile.documents?.cnicFront?.url ? '✅' : '❌');
    console.log('- cnicBack:', riderProfile.documents?.cnicBack?.url ? '✅' : '❌');
    console.log('- vehicleImage:', riderProfile.documents?.vehicleImage?.url ? '✅' : '❌');
    console.log('- vehicleReg:', riderProfile.documents?.vehicleReg?.url ? '✅' : '❌');
    console.log('- vehicleInfo.type:', riderProfile.vehicleInfo?.type || '❌');
    console.log('- bankDetails.preferredMethod:', riderProfile.bankDetails?.preferredMethod || '❌');
    console.log('- bankDetails.accountNumber:', riderProfile.bankDetails?.accountNumber || '❌');

    // Check if all required documents are uploaded (flexible check)
    const hasLicense = riderProfile.documents?.licenseImage?.url || 
                       riderProfile.documents?.licenseFront?.url ||
                       riderProfile.documents?.licenseBack?.url;
    const hasCnicFront = riderProfile.documents?.cnicFront?.url;
    const hasCnicBack = riderProfile.documents?.cnicBack?.url;
    const hasVehicle = riderProfile.documents?.vehicleImage?.url || 
                       riderProfile.documents?.vehicleReg?.url;

    // Check if vehicle info is complete
    const hasVehicleInfo = riderProfile.vehicleInfo?.type;

    // Check if bank details are complete
    const hasBankDetails = riderProfile.bankDetails?.preferredMethod || 
                           riderProfile.bankDetails?.accountNumber;

    // Build list of missing items
    const missingItems = [];
    if (!hasLicense) missingItems.push('License');
    if (!hasCnicFront) missingItems.push('CNIC Front');
    if (!hasCnicBack) missingItems.push('CNIC Back');
    if (!hasVehicle) missingItems.push('Vehicle Photo');
    if (!hasVehicleInfo) missingItems.push('Vehicle Information');
    if (!hasBankDetails) missingItems.push('Bank Details');

    if (missingItems.length > 0) {
        console.log('❌ Missing items:', missingItems);
        return res.status(400).json({
            success: false,
            error: `Please complete: ${missingItems.join(', ')}`,
            missingItems
        });
    }

    // Update user status to pending_verification
    await User.findByIdAndUpdate(userId, { status: 'pending_verification' });

    // Update rider profile application status
    riderProfile.applicationStatus = 'submitted';
    riderProfile.documents.submittedAt = new Date();
    await riderProfile.save();

    console.log('✅ RIDER_SUBMITTED_FOR_REVIEW:', userId);

    res.status(200).json({
        success: true,
        message: 'Application submitted for review',
        data: {
            status: 'pending_verification',
            submittedAt: riderProfile.documents.submittedAt,
            redirectTo: '/rider/waiting-for-approval'
        }
    });
});
