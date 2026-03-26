const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const addressSchema = new mongoose.Schema({
    label: { type: String, default: 'Home' },
    address: { type: String, required: true },
    city: String,
    area: String,
    lat: Number,
    lng: Number,
    isDefault: { type: Boolean, default: false },
});

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Please add a name'],
            trim: true,
            maxlength: [50, 'Name cannot exceed 50 characters'],
        },
        email: {
            type: String,
            required: function() { return this.role !== 'rider'; },
            unique: true,
            sparse: true,
            lowercase: true,
            match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please add a valid email'],
        },
        password: {
            type: String,
            required: [true, 'Please add a password'],
            minlength: [6, 'Password must be at least 6 characters'],
            select: false,
        },
        phone: {
            type: String,
            required: [true, 'Please add a phone number'],
            unique: true,
            sparse: true,
            match: [/^\+?[\d\s-]{10,15}$/, 'Please add a valid phone number'],
        },
        role: {
            type: String,
            enum: ['customer', 'restaurant', 'rider', 'admin'],
            default: 'customer',
        },
        avatar: {
            public_id: String,
            url: {
                type: String,
                default: 'https://ui-avatars.com/api/?name=User&background=FF2B85&color=fff',
            },
        },
        addresses: [addressSchema],
        favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant' }],
        wallet: { type: Number, default: 0 },

        // Restaurant-specific fields
        restaurantInfo: {
            restaurantName: String,
            description: String,
            cuisine: [String],
            address: String,
            city: String,
            lat: Number,
            lng: Number,
            coverImage: { public_id: String, url: String },
            logo: { public_id: String, url: String },
            openingHours: {
                open: { type: String, default: '09:00' },
                close: { type: String, default: '23:00' },
            },
            deliveryTime: { type: String, default: '30-45 min' },
            deliveryFee: { type: Number, default: 50 },
            minimumOrder: { type: Number, default: 200 },
            rating: { type: Number, default: 0 },
            totalReviews: { type: Number, default: 0 },
            isOpen: { type: Boolean, default: true },
            commission: { type: Number, default: 15 }, // platform commission %
        },

        // Rider-specific fields
        riderInfo: {
            vehicleType: { type: String, enum: ['bike', 'bicycle', 'car'], default: 'bike' },
            vehicleNumber: String,
            cnicNumber: String,
            isOnline: { type: Boolean, default: false },
            currentLocation: {
                lat: Number,
                lng: Number,
            },
            rating: { type: Number, default: 0 },
            totalDeliveries: { type: Number, default: 0 },
            totalEarnings: { type: Number, default: 0 },
            bankDetails: {
                paymentMethod: { type: String, enum: ['JazzCash', 'EasyPaisa', 'Bank'], default: 'Bank' },
                accountTitle: String,
                accountNumber: String,
                bankName: String,
            }
        },

        // Approval & verification
        status: {
            type: String,
            enum: ['pending', 'pending_verification', 'active', 'rejected', 'suspended'],
            default: 'pending'
        },
        statusReason: String, // Reason for rejection/suspension
        isVerified: { type: Boolean, default: false },
        isApproved: { type: Boolean, default: false },
        isActive: { type: Boolean, default: true },

        // OTP
        otp: String,
        otpExpire: Date,

        // Password reset
        resetPasswordToken: String,
        resetPasswordExpire: Date,
    },
    {
        timestamps: true,
    }
);

// Hash password before save
userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

// Sign JWT
userSchema.methods.getSignedJwtToken = function () {
    return jwt.sign({ id: this._id, role: this.role }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRE,
    });
};

// Match password
userSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

// Generate password reset token
userSchema.methods.getResetPasswordToken = function () {
    const resetToken = crypto.randomBytes(20).toString('hex');
    this.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    this.resetPasswordExpire = Date.now() + 10 * 60 * 1000; // 10 minutes
    return resetToken;
};

// Generate OTP
userSchema.methods.generateOTP = function () {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    this.otp = crypto.createHash('sha256').update(otp).digest('hex');
    this.otpExpire = Date.now() + 5 * 60 * 1000; // 5 minutes
    return otp;
};

// Verify OTP
userSchema.methods.verifyOTP = function (enteredOTP) {
    const hashedOTP = crypto.createHash('sha256').update(enteredOTP).digest('hex');
    return this.otp === hashedOTP && this.otpExpire > Date.now();
};

module.exports = mongoose.model('User', userSchema);
