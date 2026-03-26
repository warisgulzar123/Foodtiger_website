const crypto = require('crypto');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const RiderProfile = require('../models/RiderProfile');
const ErrorResponse = require('../utils/ErrorResponse');
const sendEmail = require('../utils/sendEmail');
const sendSMS = require('../utils/sendSMS');

// Helper: send token response with cookie
const sendTokenResponse = (user, statusCode, res) => {
    const token = user.getSignedJwtToken();
    const options = {
        expires: new Date(Date.now() + process.env.JWT_COOKIE_EXPIRE * 24 * 60 * 60 * 1000),
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
    };

    const userData = {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
        isVerified: user.isVerified,
        isApproved: user.isApproved,
    };

    res.status(statusCode).cookie('token', token, options).json({
        success: true,
        token,
        user: userData,
    });
};

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res, next) => {
    try {
        const { name, email, phone, password, role, restaurantName, cuisine, address, city } = req.body;
        
        console.log('📝 REGISTRATION ATTEMPT:', { 
            name, 
            email, 
            phone, 
            role,
            passwordLength: password?.length 
        });

        // Validate required fields
        const missingFields = [];
        if (!name) missingFields.push('name');
        if (!phone) missingFields.push('phone');
        if (!password) missingFields.push('password');
        
        if (missingFields.length > 0) {
            console.log('❌ Missing fields:', missingFields);
            return res.status(400).json({
                success: false,
                error: `Missing required fields: ${missingFields.join(', ')}`
            });
        }

        // Validate phone format (Pakistan)
        const cleanPhone = phone.replace(/\D/g, '');
        const phoneRegex = /^(\+92|0|92)?[0-9]{10}$/;
        if (!phoneRegex.test(cleanPhone)) {
            console.log('❌ Invalid phone format:', phone);
            return res.status(400).json({
                success: false,
                error: 'Invalid Pakistan phone number. Use format: 03XXXXXXXXX'
            });
        }

        // Format phone consistently
        const formattedPhone = cleanPhone.startsWith('0') ? 
            cleanPhone : 
            `0${cleanPhone.slice(-10)}`;

        // Check if phone exists
        const existingPhone = await User.findOne({ phone: formattedPhone });
        if (existingPhone) {
            console.log('❌ Phone already exists:', formattedPhone);
            return res.status(400).json({
                success: false,
                error: 'Phone number already registered'
            });
        }

        // Handle email based on role
        let userEmail = email;
        if (role === 'rider') {
            if (!email) {
                // Auto-generate email for riders
                const timestamp = Date.now();
                userEmail = `rider_${formattedPhone.slice(-6)}_${timestamp}@FoodTiger.com`;
                console.log('📧 Auto-generated email for rider:', userEmail);
            } else {
                // Check if provided email exists
                const existingEmail = await User.findOne({ email: email.toLowerCase() });
                if (existingEmail) {
                    console.log('❌ Email already exists:', email);
                    return res.status(400).json({
                        success: false,
                        error: 'Email already registered'
                    });
                }
            }
        } else {
            // Non-riders require email
            if (!email) {
                console.log('❌ Email required for role:', role);
                return res.status(400).json({
                    success: false,
                    error: 'Email is required for this role'
                });
            }
            
            // Check email exists
            const existingEmail = await User.findOne({ email: email.toLowerCase() });
            if (existingEmail) {
                console.log('❌ Email already exists:', email);
                return res.status(400).json({
                    success: false,
                    error: 'Email already registered'
                });
            }
        }

        // Validate password strength
        if (password.length < 6) {
            console.log('❌ Password too short');
            return res.status(400).json({
                success: false,
                error: 'Password must be at least 6 characters'
            });
        }

        // Build user data
        const userData = {
            name: name.trim(),
            email: userEmail.toLowerCase(),
            phone: formattedPhone,
            password,
            role: role || 'customer'
        };

        // Add restaurant info if registering as restaurant
        if (role === 'restaurant') {
            userData.restaurantInfo = {
                restaurantName,
                cuisine: cuisine ? (Array.isArray(cuisine) ? cuisine : cuisine.split(',')) : [],
                address: address || '',
                city: city || '',
            };
            userData.isApproved = false;
            userData.status = 'draft';  // Start as draft - needs profile completion
        }

        // Rider needs approval too
        if (role === 'rider') {
            userData.isApproved = false;
            userData.status = 'pending';
            userData.isVerified = false;
        }

        // Customer is auto-approved
        if (!role || role === 'customer') {
            userData.isApproved = true;
            userData.isVerified = true;
        }

        console.log('USER_MODEL_INPUT:', JSON.stringify(userData, null, 2));
        const user = await User.create(userData);
        console.log('✅ REGISTRATION_SUCCESS: User created with ID:', user._id);

        // Create Restaurant document for restaurant role
        if (role === 'restaurant') {
            try {
                // Get coordinates from address/city using Karachi area mapping
                const { getAreaCoords, KARACHI_CENTER } = require('../utils/karachiLocations');
                
                // Try to find coordinates from address or city
                let coordinates = [KARACHI_CENTER.lng, KARACHI_CENTER.lat]; // Default to Karachi center
                
                // Try matching address to area name
                const fullAddress = `${address || ''} ${city || ''}`.trim();
                const areaCoords = getAreaCoords(fullAddress) || getAreaCoords(city);
                
                if (areaCoords) {
                    coordinates = [areaCoords.lng, areaCoords.lat];
                    console.log('📍 Found coordinates for area:', fullAddress, '→', coordinates);
                } else {
                    console.log('⚠️ Using default Karachi center coordinates for:', fullAddress);
                }
                
                const restaurant = await Restaurant.create({
                    owner: user._id,
                    name: restaurantName || name,
                    description: 'Restaurant description pending update',  // Default description
                    email: userEmail.toLowerCase(),
                    businessEmail: userEmail.toLowerCase(),  // Use same email
                    phone: formattedPhone,
                    phoneNumber: formattedPhone,  // Both phone fields
                    cuisine: cuisine ? (Array.isArray(cuisine) ? cuisine : cuisine.split(',').map(c => c.trim())) : ['General'],
                    address: address || 'Address to be updated',
                    city: city || 'Karachi',
                    location: {
                        type: 'Point',
                        coordinates: coordinates  // [lng, lat] from area mapping
                    },
                    status: 'draft',  // Start as draft - needs profile completion
                    onboardingCompleted: false,
                    averageRating: 0,
                    totalReviews: 0
                });
                console.log('🍽️ RESTAURANT_CREATED:', {
                    id: restaurant._id,
                    name: restaurant.name,
                    city: restaurant.city,
                    location: restaurant.location,
                    status: restaurant.status
                });
            } catch (restaurantError) {
                console.error('❌ RESTAURANT_CREATE_ERROR:', restaurantError);
                // Don't fail the whole registration, but log the error
            }
        }

        // Create empty rider profile for riders
        if (role === 'rider') {
            await RiderProfile.create({
                userId: user._id,
                personalInfo: {
                    fullName: name,
                    phone: formattedPhone
                },
                applicationStatus: 'draft'
            });
            console.log('RIDER_PROFILE_CREATED: For user:', user._id);
        }

        // For riders, send special response indicating profile completion needed
        if (role === 'rider') {
            const token = user.getSignedJwtToken();
            return res.status(201).json({
                success: true,
                token,
                requiresProfileCompletion: true,
                redirectTo: '/rider/complete-profile',
                user: {
                    _id: user._id,
                    name: user.name,
                    phone: user.phone,
                    role: user.role,
                    status: user.status
                }
            });
        }

        // For restaurants, send special response indicating profile completion needed
        if (role === 'restaurant') {
            const token = user.getSignedJwtToken();
            return res.status(201).json({
                success: true,
                token,
                requiresProfileCompletion: true,
                redirectTo: '/restaurant/signup',
                user: {
                    _id: user._id,
                    name: user.name,
                    email: user.email,
                    phone: user.phone,
                    role: user.role,
                    status: user.status
                }
            });
        }

        sendTokenResponse(user, 201, res);
    } catch (err) {
        console.error('❌ REGISTER ERROR FULL:', {
            message: err.message,
            stack: err.stack,
            code: err.code,
            keyPattern: err.keyPattern,
            keyValue: err.keyValue,
            errors: err.errors,
            name: err.name
        });
        
        // Handle duplicate key error
        if (err.code === 11000) {
            const field = Object.keys(err.keyPattern || {})[0] || 'field';
            return res.status(400).json({
                success: false,
                error: `${field} already exists`,
                duplicateField: field
            });
        }
        
        // Handle validation errors
        if (err.name === 'ValidationError') {
            const messages = Object.values(err.errors || {}).map(e => e.message);
            return res.status(400).json({
                success: false,
                error: messages.join(', ') || err.message
            });
        }
        
        res.status(500).json({ 
            success: false, 
            error: err.message || 'Server error'
        });
    }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        console.log('--- LOGIN ATTEMPT ---');
        console.log('EMAIL:', email);

        if (!email || !password) {
            console.log('LOGIN_FAILED: Missing email or password');
            return next(new ErrorResponse('Please provide an email and password', 400));
        }

        // Find user with password
        const user = await User.findOne({ email }).select('+password');
        if (!user) {
            console.log('LOGIN_FAILED: No user found for email:', email);
            return next(new ErrorResponse('Invalid email or password', 401));
        }

        console.log('LOGIN_DEBUG: User found in DB. Verifying password...');
        // Check password
        const isMatch = await user.matchPassword(password);
        console.log('LOGIN_DEBUG: Password Match Result:', isMatch);

        if (!isMatch) {
            console.log('LOGIN_FAILED: Password mismatch for user:', email);
            return next(new ErrorResponse('Invalid email or password', 401));
        }

        // Check if account is active
        if (!user.isActive) {
            console.log('LOGIN_FAILED: Account deactivated for user:', email);
            return next(new ErrorResponse('Your account has been deactivated. Contact support.', 403));
        }

        // Check status for riders - Allow login but return redirect info
        if (user.role === 'rider') {
            const statusRedirects = {
                'pending': '/rider/complete-profile',
                'pending_verification': '/rider/waiting-for-approval',
                'rejected': '/rider/rejected',
                'suspended': '/rider/suspended'
            };

            const statusMessages = {
                'pending': 'Please complete your profile to continue.',
                'pending_verification': 'Your application is under review.',
                'rejected': `Application rejected: ${user.statusReason || 'Not specified'}`,
                'suspended': `Account suspended: ${user.statusReason || 'Not specified'}`
            };

            // For non-active riders, return special response with redirect
            if (user.status !== 'active') {
                console.log('RIDER_LOGIN: Status is', user.status, '- returning redirect');
                const token = user.getSignedJwtToken();
                return res.status(200).json({
                    success: true,
                    token,
                    requiresRedirect: true,
                    redirectTo: statusRedirects[user.status],
                    statusMessage: statusMessages[user.status],
                    user: {
                        _id: user._id,
                        name: user.name,
                        phone: user.phone,
                        role: user.role,
                        status: user.status
                    }
                });
            }
        }

        // Check status for restaurants
        if (user.role === 'restaurant') {
            const statusMessages = {
                'pending': 'Your restaurant application is pending review.',
                'pending_verification': 'Your restaurant application is under review.',
                'rejected': `Your restaurant application was rejected. Reason: ${user.statusReason || 'Not specified'}.`,
                'suspended': `Your restaurant account is suspended. Reason: ${user.statusReason || 'Not specified'}.`
            };

            if (user.status !== 'active') {
                const message = statusMessages[user.status] || 'Restaurant not approved yet.';
                console.log('LOGIN_FAILED: Restaurant status is', user.status);
                return next(new ErrorResponse(message, 403));
            }
        }

        console.log('LOGIN_SUCCESS: Sending token for user:', email);
        sendTokenResponse(user, 200, res);
    } catch (err) {
        console.error('LOGIN_INTERNAL_ERROR:', err);
        next(err);
    }
};

// @desc    Logout user / clear cookie
// @route   POST /api/auth/logout
// @access  Private
exports.logout = async (req, res, next) => {
    try {
        res.cookie('token', 'none', {
            expires: new Date(Date.now() + 5 * 1000),
            httpOnly: true,
        });

        res.status(200).json({ success: true, message: 'Logged out successfully' });
    } catch (err) {
        next(err);
    }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        res.status(200).json({ success: true, user });
    } catch (err) {
        next(err);
    }
};

// @desc    Update user profile
// @route   PUT /api/auth/update-profile
// @access  Private
exports.updateProfile = async (req, res, next) => {
    try {
        const fieldsToUpdate = {};
        if (req.body.name) fieldsToUpdate.name = req.body.name;
        if (req.body.phone) fieldsToUpdate.phone = req.body.phone;

        const user = await User.findByIdAndUpdate(req.user.id, fieldsToUpdate, {
            new: true,
            runValidators: true,
        });

        res.status(200).json({ success: true, user });
    } catch (err) {
        next(err);
    }
};

// @desc    Update password
// @route   PUT /api/auth/update-password
// @access  Private
exports.updatePassword = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id).select('+password');

        if (!(await user.matchPassword(req.body.currentPassword))) {
            return next(new ErrorResponse('Current password is incorrect', 401));
        }

        user.password = req.body.newPassword;
        await user.save();

        sendTokenResponse(user, 200, res);
    } catch (err) {
        next(err);
    }
};

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
exports.forgotPassword = async (req, res, next) => {
    try {
        const user = await User.findOne({ email: req.body.email });
        if (!user) {
            return next(new ErrorResponse('No account found with this email', 404));
        }

        const resetToken = user.getResetPasswordToken();
        await user.save({ validateBeforeSave: false });

        const resetUrl = `${process.env.CLIENT_URL}/reset-password/${resetToken}`;
        const html = `
      <h1>Password Reset Request</h1>
      <p>You requested a password reset for your FoodTiger account.</p>
      <p>Click the link below to reset your password:</p>
      <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background-color: #FF2B85; color: white; text-decoration: none; border-radius: 8px;">Reset Password</a>
      <p>This link will expire in 10 minutes.</p>
      <p>If you didn't request this, please ignore this email.</p>
    `;

        try {
            await sendEmail({ email: user.email, subject: 'FoodTiger - Password Reset', html });
            res.status(200).json({ success: true, message: 'Password reset email sent' });
        } catch (err) {
            user.resetPasswordToken = undefined;
            user.resetPasswordExpire = undefined;
            await user.save({ validateBeforeSave: false });
            return next(new ErrorResponse('Email could not be sent', 500));
        }
    } catch (err) {
        next(err);
    }
};

// @desc    Reset password
// @route   PUT /api/auth/reset-password/:resettoken
// @access  Public
exports.resetPassword = async (req, res, next) => {
    try {
        const resetPasswordToken = crypto
            .createHash('sha256')
            .update(req.params.resettoken)
            .digest('hex');

        const user = await User.findOne({
            resetPasswordToken,
            resetPasswordExpire: { $gt: Date.now() },
        });

        if (!user) {
            return next(new ErrorResponse('Invalid or expired reset token', 400));
        }

        user.password = req.body.password;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        await user.save();

        sendTokenResponse(user, 200, res);
    } catch (err) {
        next(err);
    }
};

// @desc    Send OTP
// @route   POST /api/auth/send-otp
// @access  Public
exports.sendOTP = async (req, res, next) => {
    try {
        const { phone } = req.body;
        if (!phone) {
            return next(new ErrorResponse('Phone number is required', 400));
        }

        let user = await User.findOne({ phone });
        if (!user) {
            return next(new ErrorResponse('No account found with this phone number', 404));
        }

        const otp = user.generateOTP();
        await user.save({ validateBeforeSave: false });

        await sendSMS(phone, `Your FoodTiger verification code is: ${otp}`);

        res.status(200).json({
            success: true,
            message: 'OTP sent successfully',
            ...(process.env.NODE_ENV !== 'production' && { otp }), // Show OTP in dev
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Verify OTP
// @route   POST /api/auth/verify-otp
// @access  Public
exports.verifyOTP = async (req, res, next) => {
    try {
        const { phone, otp } = req.body;
        if (!phone || !otp) {
            return next(new ErrorResponse('Phone number and OTP are required', 400));
        }

        const user = await User.findOne({ phone }).select('+otp +otpExpire');
        if (!user) {
            return next(new ErrorResponse('No account found with this phone number', 404));
        }

        if (!user.verifyOTP(otp)) {
            return next(new ErrorResponse('Invalid or expired OTP', 400));
        }

        user.isVerified = true;
        user.otp = undefined;
        user.otpExpire = undefined;
        await user.save({ validateBeforeSave: false });

        sendTokenResponse(user, 200, res);
    } catch (err) {
        next(err);
    }
};
