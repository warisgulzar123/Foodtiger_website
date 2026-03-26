const RiderProfile = require('../models/RiderProfile');
const User = require('../models/User');
const ErrorResponse = require('../utils/ErrorResponse');

// @desc    Get rider profile
// @route   GET /api/rider/profile
// @access  Private/Rider
exports.getRiderProfile = async (req, res, next) => {
    try {
        console.log('📋 Fetching profile for user:', req.user.id);
        
        let profile = await RiderProfile.findOne({ userId: req.user.id }).lean();

        if (!profile) {
            // Create a default profile if it doesn't exist
            profile = await RiderProfile.create({
                userId: req.user.id,
                personalInfo: {
                    address: {},
                    emergencyContact: {}
                },
                vehicleInfo: { type: 'motorcycle' }
            });
            console.log('✅ Created new profile for user');
        }

        // Get user data
        const user = await User.findById(req.user.id).select('-password').lean();

        // Prepare complete response with document URLs
        const responseData = {
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: user.role,
                status: user.status
            },
            profile: {
                personalInfo: {
                    fullName: profile.personalInfo?.fullName || user.name || '',
                    phone: profile.personalInfo?.phone || user.phone || '',
                    email: profile.personalInfo?.email || user.email || '',
                    dateOfBirth: profile.personalInfo?.dateOfBirth || '',
                    cnic: profile.personalInfo?.cnic || '',
                    address: profile.personalInfo?.address || { street: '', city: 'Karachi', area: '' },
                    emergencyContact: profile.personalInfo?.emergencyContact || { name: '', phone: '', relation: '' }
                },
                vehicleInfo: {
                    type: profile.vehicleInfo?.type || '',
                    model: profile.vehicleInfo?.model || '',
                    color: profile.vehicleInfo?.color || '',
                    registrationNumber: profile.vehicleInfo?.registrationNumber || ''
                },
                // Return document URLs directly for easy access
                documents: {
                    licenseImage: profile.documents?.licenseImage?.url || null,
                    licenseFront: profile.documents?.licenseFront?.url || null,
                    licenseBack: profile.documents?.licenseBack?.url || null,
                    cnicFront: profile.documents?.cnicFront?.url || null,
                    cnicBack: profile.documents?.cnicBack?.url || null,
                    vehicleImage: profile.documents?.riderWithVehicle?.url || profile.documents?.vehicleImage?.url || null,
                    vehicleReg: profile.documents?.vehicleReg?.url || null,
                    profilePhoto: profile.documents?.profilePhoto?.url || null,
                    isVerified: profile.documents?.isVerified || false
                },
                bankDetails: profile.bankDetails || {},
                applicationStatus: profile.applicationStatus || 'draft',
                stats: profile.stats || {}
            }
        };

        console.log('📄 Documents found:', Object.keys(responseData.profile.documents).filter(k => responseData.profile.documents[k]));

        res.status(200).json({
            success: true,
            data: responseData,
        });
    } catch (err) {
        console.error('❌ Get profile error:', err);
        next(err);
    }
};

// @desc    Update rider profile
// @route   PUT /api/rider/profile
// @access  Private/Rider
exports.updateRiderProfile = async (req, res, next) => {
    try {
        const { personalInfo, vehicleInfo, bankDetails, name, phone } = req.body;

        console.log('📝 Updating profile for user:', req.user.id);

        // Update User model fields if provided
        if (name || phone) {
            await User.findByIdAndUpdate(req.user.id, { name, phone });
        }

        // Sanitize personalInfo to prevent CastError for undefined nested objects
        const sanitizedPersonalInfo = personalInfo ? {
            ...personalInfo,
            address: personalInfo.address || {},
            emergencyContact: personalInfo.emergencyContact || {}
        } : undefined;

        const updateData = {};
        if (sanitizedPersonalInfo) updateData.personalInfo = sanitizedPersonalInfo;
        if (vehicleInfo) updateData.vehicleInfo = vehicleInfo;
        if (bankDetails) updateData.bankDetails = bankDetails;

        const profile = await RiderProfile.findOneAndUpdate(
            { userId: req.user.id },
            { $set: updateData },
            { 
                new: true, 
                runValidators: true,
                setDefaultsOnInsert: true,
                upsert: true
            }
        );

        console.log('✅ Profile updated successfully');

        res.status(200).json({
            success: true,
            data: profile,
        });
    } catch (err) {
        console.error('❌ Update profile error:', err);
        
        // Handle CastError specifically
        if (err.name === 'CastError') {
            return res.status(400).json({
                success: false,
                error: 'Invalid data format. Please check your input.'
            });
        }
        
        next(err);
    }
};

// @desc    Upload rider documents
// @route   POST /api/rider/documents
// @access  Private/Rider
exports.uploadDocuments = async (req, res, next) => {
    try {
        // This assumes middleware like cloudinary handles the upload and puts urls in req.body.docs
        const { docs } = req.body; // e.g., { cnicFront: 'url', cnicBack: 'url' }

        const profile = await RiderProfile.findOneAndUpdate(
            { user: req.user.id },
            {
                $set: {
                    "documents": { ...docs }
                },
            },
            { new: true }
        );

        res.status(200).json({
            success: true,
            data: profile,
        });
    } catch (err) {
        next(err);
    }
};
