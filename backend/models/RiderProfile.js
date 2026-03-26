const mongoose = require('mongoose');

const RiderProfileSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true
    },
    
    // Personal Information
    personalInfo: {
        fullName: {
            type: String,
            required: true
        },
        phone: {
            type: String,
            required: true
        },
        alternatePhone: String,
        dateOfBirth: Date,
        cnic: String,
        address: {
            type: {
                street: String,
                city: { type: String, default: 'Karachi' },
                area: String
            },
            default: {}  // Prevent CastError for undefined
        },
        emergencyContact: {
            type: {
                name: String,
                phone: String,
                relation: String
            },
            default: {}  // Prevent CastError for undefined
        }
    },

    // Vehicle Information
    vehicleInfo: {
        type: {
            type: String,
            enum: ['motorcycle', 'bicycle', 'car', 'scooter'],
            required: false  // Optional during registration, filled later
        },
        model: String,
        color: String,
        registrationNumber: String,
        insuranceExpiry: Date
    },

    // Documents
    documents: {
        licenseNumber: String,
        licenseImage: {
            url: String,
            publicId: String,
            uploadedAt: Date
        },
        licenseBack: {
            url: String,
            publicId: String,
            uploadedAt: Date
        },
        cnicFront: {
            url: String,
            publicId: String,
            uploadedAt: Date
        },
        cnicBack: {
            url: String,
            publicId: String,
            uploadedAt: Date
        },
        vehicleReg: {
            url: String,
            publicId: String,
            uploadedAt: Date
        },
        riderWithVehicle: {
            url: String,
            publicId: String,
            uploadedAt: Date
        },
        vehicleImage: {
            url: String,
            publicId: String,
            uploadedAt: Date
        },
        profilePhoto: {
            url: String,
            publicId: String,
            uploadedAt: Date
        },
        submittedAt: Date,
        isVerified: {
            type: Boolean,
            default: false
        },
        verifiedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        verifiedAt: Date
    },

    // Bank Details
    bankDetails: {
        accountTitle: String,
        accountNumber: String,
        bankName: String,
        iban: String,
        jazzCashNumber: String,
        easyPaisaNumber: String,
        preferredMethod: {
            type: String,
            enum: ['bank', 'jazzcash', 'easypaisa'],
            default: 'bank'
        }
    },

    // Statistics
    stats: {
        totalDeliveries: { type: Number, default: 0 },
        totalEarnings: { type: Number, default: 0 },
        totalDistance: { type: Number, default: 0 },
        averageRating: { type: Number, default: 0 },
        completionRate: { type: Number, default: 100 },
        onTimeRate: { type: Number, default: 100 },
        todayEarnings: { type: Number, default: 0 },
        todayDeliveries: { type: Number, default: 0 },
        weeklyEarnings: { type: Number, default: 0 },
        monthlyEarnings: { type: Number, default: 0 }
    },

    // Status
    status: {
        isOnline: { type: Boolean, default: false },
        onlineSince: Date,  // Timestamp when rider went online
        isActive: { type: Boolean, default: true },
        currentOrderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Order'
        },
        lastSeen: Date,
        rejectionCount: { type: Number, default: 0 }
    },

    // Location
    location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [0, 0] }, // [lng, lat]
        lastUpdated: Date
    },

    // Ratings received
    ratings: [{
        customerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        orderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Order'
        },
        rating: { type: Number, min: 1, max: 5 },
        review: String,
        createdAt: { type: Date, default: Date.now }
    }],

    // Earnings history
    earnings: [{
        orderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Order'
        },
        amount: Number,
        type: {
            type: String,
            enum: ['delivery', 'bonus', 'tip', 'penalty']
        },
        date: { type: Date, default: Date.now }
    }],

    // Withdrawals
    withdrawals: [{
        amount: Number,
        method: {
            type: String,
            enum: ['bank', 'jazzcash', 'easypaisa']
        },
        status: {
            type: String,
            enum: ['pending', 'processing', 'completed', 'failed'],
            default: 'pending'
        },
        transactionId: String,
        requestedAt: { type: Date, default: Date.now },
        processedAt: Date
    }],

    // Application status
    applicationStatus: {
        type: String,
        enum: ['draft', 'submitted', 'under_review', 'approved', 'rejected'],
        default: 'draft'
    },

    // Admin review
    review: {
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        reviewedAt: Date,
        notes: String,
        rejectionReason: String
    },

    // Notifications/FCM token
    fcmToken: String,

    // Zones they can operate in
    operatingZones: [String] // Karachi area names
}, {
    timestamps: true
});

// Indexes
RiderProfileSchema.index({ userId: 1 });
RiderProfileSchema.index({ 'status.isOnline': 1, 'status.isActive': 1 });
RiderProfileSchema.index({ 'location.coordinates': '2dsphere' });
RiderProfileSchema.index({ applicationStatus: 1 });

// Method to calculate average rating
RiderProfileSchema.methods.calculateAverageRating = function() {
    if (this.ratings.length === 0) {
        this.stats.averageRating = 0;
        return 0;
    }
    
    const sum = this.ratings.reduce((acc, r) => acc + r.rating, 0);
    this.stats.averageRating = Math.round((sum / this.ratings.length) * 10) / 10;
    return this.stats.averageRating;
};

// Method to add earnings
RiderProfileSchema.methods.addEarning = function(amount, type, orderId) {
    this.earnings.push({ amount, type, orderId });
    this.stats.totalEarnings += amount;
    this.stats.todayEarnings += amount;
    this.stats.weeklyEarnings += amount;
    this.stats.monthlyEarnings += amount;
    return this.save();
};

// Method to reset daily stats
RiderProfileSchema.methods.resetDailyStats = function() {
    this.stats.todayEarnings = 0;
    this.stats.todayDeliveries = 0;
    return this.save();
};

// Method to reset weekly stats
RiderProfileSchema.methods.resetWeeklyStats = function() {
    this.stats.weeklyEarnings = 0;
    return this.save();
};

// Method to reset monthly stats
RiderProfileSchema.methods.resetMonthlyStats = function() {
    this.stats.monthlyEarnings = 0;
    return this.save();
};

// Static to find nearby riders
RiderProfileSchema.statics.findNearby = function(coordinates, maxDistance = 5000) {
    return this.find({
        'status.isOnline': true,
        'status.isActive': true,
        'documents.isVerified': true,
        'status.currentOrderId': { $exists: false },
        location: {
            $near: {
                $geometry: {
                    type: 'Point',
                    coordinates
                },
                $maxDistance: maxDistance
            }
        }
    });
};

module.exports = mongoose.model('RiderProfile', RiderProfileSchema);
