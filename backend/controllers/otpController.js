const Otp = require('../models/Otp');
const User = require('../models/User');
const RiderProfile = require('../models/RiderProfile');
const ErrorResponse = require('../utils/ErrorResponse');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const twilio = require('twilio');

// Twilio Credentials - Use environment variables
const ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const VERIFY_SERVICE_SID = process.env.TWILIO_VERIFY_SERVICE_SID;

// Initialize Twilio client (only if credentials are available)
let client = null;
let verifyService = null;

if (ACCOUNT_SID && AUTH_TOKEN && VERIFY_SERVICE_SID) {
    client = twilio(ACCOUNT_SID, AUTH_TOKEN);
    verifyService = client.verify.v2.services(VERIFY_SERVICE_SID);
    console.log('✅ Twilio Verify API initialized with service:', VERIFY_SERVICE_SID);
} else {
    console.log('⚠️ Twilio credentials not configured - using fallback OTP mode');
}

// Store OTPs in memory as fallback
const memoryOtpStore = new Map();

// Helper: Format Pakistan phone number
const formatPakistanNumber = (phone) => {
    let cleaned = phone.replace(/\D/g, '');
    
    // Handle different Pakistan formats
    if (cleaned.startsWith('92') && cleaned.length === 12) {
        return `+${cleaned}`;
    } else if (cleaned.startsWith('0') && cleaned.length === 11) {
        return `+92${cleaned.substring(1)}`;
    } else if (cleaned.length === 10) {
        return `+92${cleaned}`;
    } else if (cleaned.length === 13 && cleaned.startsWith('0092')) {
        return `+92${cleaned.substring(4)}`;
    }
    return phone.startsWith('+') ? phone : `+${cleaned}`;
};

// Helper: Store OTP locally
function storeOTP(phone, otp) {
    memoryOtpStore.set(phone, {
        otp,
        expiresAt: Date.now() + 5 * 60 * 1000,
        attempts: 0,
        createdAt: Date.now()
    });
}

// @desc    Send OTP to phone
// @route   POST /api/rider/send-otp
// @access  Public
exports.sendOTP = async (req, res, next) => {
    try {
        const { phone } = req.body;
        
        console.log('📱 Send OTP request for:', phone);

        if (!phone) {
            return res.status(400).json({
                success: false,
                error: 'Please provide a phone number'
            });
        }

        // Format phone number
        const formattedPhone = formatPakistanNumber(phone);
        console.log('📱 Formatted phone:', formattedPhone);

        // Send OTP via Twilio Verify API
        try {
            const verification = await verifyService.verifications.create({
                to: formattedPhone,
                channel: 'sms'
            });
            
            console.log('✅ Twilio Verify response:', verification.sid, verification.status);

            return res.json({
                success: true,
                message: 'OTP sent successfully via Twilio Verify',
                sid: verification.sid,
                status: verification.status
            });
        } catch (twilioError) {
            console.error('❌ Twilio Verify error:', twilioError.message);
            
            // Fallback to local OTP for development
            const otp = Math.floor(100000 + Math.random() * 900000).toString();
            const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

            // Save to DB
            try {
                await Otp.findOneAndUpdate(
                    { phone: formattedPhone },
                    { otp, expiresAt },
                    { upsert: true, new: true }
                );
            } catch (dbError) {
                storeOTP(formattedPhone, otp);
            }

            console.log(`📱 Fallback OTP for ${formattedPhone}: ${otp}`);

            return res.json({
                success: true,
                message: 'OTP sent (fallback mode)',
                devOtp: otp
            });
        }
    } catch (err) {
        console.error('Send OTP error:', err);
        res.status(500).json({
            success: false,
            error: err.message || 'Failed to send OTP'
        });
    }
};

// @desc    Verify OTP and Login/Register
// @route   POST /api/rider/verify-otp
// @access  Public
exports.verifyOTP = async (req, res, next) => {
    try {
        const { phone, otp } = req.body;

        if (!phone || !otp) {
            return res.status(400).json({
                success: false,
                error: 'Please provide phone and OTP'
            });
        }

        const formattedPhone = formatPakistanNumber(phone);
        console.log('📱 Verify OTP for:', formattedPhone);

        // Verify OTP via Twilio Verify API
        try {
            const verificationCheck = await verifyService.verificationChecks.create({
                to: formattedPhone,
                code: otp
            });

            console.log('✅ Verify check result:', verificationCheck.status);

            if (verificationCheck.status === 'approved') {
                return handleVerifiedUser(formattedPhone, res);
            } else {
                return res.status(400).json({
                    success: false,
                    error: 'Invalid OTP'
                });
            }
        } catch (twilioError) {
            console.error('❌ Twilio Verify check error:', twilioError.message);
            
            // Fallback to local OTP verification
            let otpRecord = null;
            try {
                otpRecord = await Otp.findOne({ phone: formattedPhone, otp });
            } catch (dbError) {
                const memoryOtp = memoryOtpStore.get(formattedPhone);
                if (memoryOtp && memoryOtp.otp === otp && Date.now() < memoryOtp.expiresAt) {
                    otpRecord = { _id: 'memory', otp, phone: formattedPhone };
                }
            }

            if (!otpRecord) {
                return res.status(400).json({
                    success: false,
                    error: 'Invalid or expired OTP'
                });
            }

            // Delete OTP record once used
            try {
                await Otp.deleteOne({ _id: otpRecord._id });
            } catch (e) {
                memoryOtpStore.delete(formattedPhone);
            }

            return handleVerifiedUser(formattedPhone, res);
        }
    } catch (err) {
        console.error('Verify OTP error:', err);
        res.status(500).json({
            success: false,
            error: err.message || 'Failed to verify OTP'
        });
    }
};

// Helper function to handle verified user
async function handleVerifiedUser(phone, res) {
    // Find or create rider user
    let user = await User.findOne({ phone, role: 'rider' });

    if (!user) {
        // Check if user exists with this phone but different role
        const existingUser = await User.findOne({ phone });
        if (existingUser && existingUser.role !== 'rider') {
            return res.status(400).json({
                success: false,
                error: 'This phone is registered with another role'
            });
        }

        // Create new rider with pending status
        user = await User.create({
            phone,
            email: `rider_${phone.slice(-4)}_${Date.now()}@FoodTiger.com`,
            name: `Rider ${phone.slice(-4)}`,
            role: 'rider',
            status: 'pending',
            password: crypto.randomBytes(16).toString('hex') // Dummy password
        });

        // Create empty rider profile
        await RiderProfile.create({
            userId: user._id,
            personalInfo: {
                fullName: user.name,
                phone
            },
            applicationStatus: 'draft'
        });
        
        console.log('✅ New rider created:', user._id);
    }

    // Generate Token
    const token = user.getSignedJwtToken();

    // Determine redirect based on status
    let redirectTo = '/rider/dashboard';
    let statusMessage = 'Login successful';

    if (user.status === 'pending') {
        redirectTo = '/rider/step2-documents';
        statusMessage = 'Please complete your profile';
    } else if (user.status === 'pending_verification') {
        redirectTo = '/rider/waiting-for-approval';
        statusMessage = 'Your application is under review';
    } else if (user.status === 'rejected') {
        redirectTo = '/rider/rejected';
        statusMessage = 'Your application was rejected';
    } else if (user.status === 'suspended') {
        redirectTo = '/rider/suspended';
        statusMessage = 'Your account is suspended';
    }

    res.status(200).json({
        success: true,
        token,
        user: {
            id: user._id,
            name: user.name,
            phone: user.phone,
            role: user.role,
            status: user.status
        },
        requiresRedirect: user.status !== 'active',
        redirectTo,
        statusMessage
    });
}

// @desc    Resend OTP (60 second cooldown)
// @route   POST /api/rider/resend-otp
// @access  Public
exports.resendOTP = async (req, res, next) => {
    try {
        const { phone } = req.body;

        if (!phone) {
            return res.status(400).json({
                success: false,
                error: 'Please provide a phone number'
            });
        }

        const formattedPhone = formatPakistanNumber(phone);
        console.log('📱 Resend OTP request for:', formattedPhone);

        // Check cooldown in memory store
        const cooldownKey = `cooldown:${formattedPhone}`;
        const now = Date.now();
        
        if (memoryOtpStore.has(cooldownKey)) {
            const cooldownEnd = memoryOtpStore.get(cooldownKey);
            if (now < cooldownEnd) {
                const remaining = Math.ceil((cooldownEnd - now) / 1000);
                return res.status(429).json({
                    success: false,
                    error: `Please wait ${remaining} seconds before requesting a new OTP`,
                    retryAfter: remaining
                });
            }
        }

        // Send OTP via Twilio Verify API
        try {
            const verification = await verifyService.verifications.create({
                to: formattedPhone,
                channel: 'sms'
            });
            
            console.log('✅ Twilio Verify resend:', verification.sid);

            // Set cooldown (60 seconds)
            memoryOtpStore.set(cooldownKey, now + 60000);

            return res.json({
                success: true,
                message: 'OTP resent successfully via Twilio Verify',
                sid: verification.sid,
                status: verification.status
            });
        } catch (twilioError) {
            console.error('❌ Twilio Verify resend error:', twilioError.message);
            
            // Fallback to local OTP
            const otp = Math.floor(100000 + Math.random() * 900000).toString();
            const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

            // Save to DB
            try {
                await Otp.findOneAndUpdate(
                    { phone: formattedPhone },
                    { otp, expiresAt },
                    { upsert: true, new: true }
                );
            } catch (dbError) {
                storeOTP(formattedPhone, otp);
            }

            // Set cooldown (60 seconds)
            memoryOtpStore.set(cooldownKey, now + 60000);

            console.log(`📱 Fallback resend OTP for ${formattedPhone}: ${otp}`);

            return res.json({
                success: true,
                message: 'OTP resent (fallback mode)',
                devOtp: otp
            });
        }
    } catch (err) {
        console.error('Resend OTP error:', err);
        res.status(500).json({
            success: false,
            error: err.message || 'Failed to resend OTP'
        });
    }
};
