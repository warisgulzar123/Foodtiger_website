const mongoose = require('mongoose');

const RestaurantApplicationSchema = new mongoose.Schema({
    // Owner Information
    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    
    // Step 1: Basic Information
    basicInfo: {
        restaurantName: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },
        phone: {
            type: String,
            required: true
        },
        alternatePhone: String,
        businessAddress: {
            street: String,
            area: String,
            city: {
                type: String,
                default: 'Karachi'
            },
            coordinates: {
                type: [Number], // [lng, lat]
                index: '2dsphere'
            }
        },
        cuisineTypes: [{
            type: String,
            enum: [
                'Pakistani', 'BBQ', 'Fast Food', 'Chinese', 'Italian', 
                'Indian', 'Thai', 'Japanese', 'Mexican', 'Arabic', 
                'Continental', 'Desserts', 'Beverages', 'Street Food',
                'Seafood', 'Healthy Food', 'Cafe', 'Bakery', 'Pizza',
                'Burgers', 'Biryani', 'Karachi Special', 'North Indian',
                'South Indian', 'Mughlai', 'Lebanese', 'Turkish'
            ]
        }],
        businessRegistrationNumber: String,
        taxId: String,
        description: String
    },
    
    // Step 2: Documents
    documents: {
        businessCertificate: {
            url: String,
            publicId: String,
            uploadedAt: Date,
            verified: { type: Boolean, default: false }
        },
        ownerCnicFront: {
            url: String,
            publicId: String,
            uploadedAt: Date,
            verified: { type: Boolean, default: false }
        },
        ownerCnicBack: {
            url: String,
            publicId: String,
            uploadedAt: Date,
            verified: { type: Boolean, default: false }
        },
        menuDocument: {
            url: String,
            publicId: String,
            uploadedAt: Date
        },
        additionalDocuments: [{
            name: String,
            url: String,
            publicId: String,
            uploadedAt: Date,
            verified: { type: Boolean, default: false }
        }]
    },
    
    // Step 3: Bank Details
    bankDetails: {
        accountTitle: {
            type: String,
            required: true
        },
        accountNumber: {
            type: String,
            required: true
        },
        bankName: {
            type: String,
            required: true
        },
        iban: {
            type: String,
            required: true
        },
        branchCode: String
    },
    
    // Step 4: Commercial Package
    commercialPackage: {
        tier: {
            type: String,
            enum: ['basic', 'standard', 'premium'],
            required: true
        },
        commission: {
            type: Number,
            required: true
        },
        features: [String],
        agreedAt: Date,
        contractUrl: String,
        eSignature: {
            signatureData: String, // Base64 signature image
            signedAt: Date,
            ipAddress: String
        }
    },
    
    // Application Status
    status: {
        type: String,
        enum: ['draft', 'submitted', 'under_review', 'approved', 'rejected'],
        default: 'draft'
    },
    
    // Admin Review
    review: {
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        reviewedAt: Date,
        notes: String,
        rejectionReason: String,
        commissionOverride: Number, // If admin negotiated different commission
        documentFeedback: [{
            document: String,
            issue: String,
            action: String // 'resubmit', 'clarify', etc.
        }]
    },
    
    // Current Step
    currentStep: {
        type: Number,
        default: 1,
        min: 1,
        max: 4
    },
    
    // Completed Steps
    completedSteps: [{
        type: Number,
        enum: [1, 2, 3, 4]
    }],
    
    // Restaurant ID (created after approval)
    restaurantId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Restaurant'
    },
    
    // Metadata
    submittedAt: Date,
    approvedAt: Date,
    rejectedAt: Date,
    
    // Email notifications sent
    notifications: [{
        type: {
            type: String,
            enum: ['submission_received', 'under_review', 'approved', 'rejected', 'document_request']
        },
        sentAt: Date,
        email: String
    }]
}, {
    timestamps: true
});

// Indexes
RestaurantApplicationSchema.index({ ownerId: 1 });
RestaurantApplicationSchema.index({ status: 1 });
RestaurantApplicationSchema.index({ 'basicInfo.email': 1 });
RestaurantApplicationSchema.index({ createdAt: -1 });

// Virtual for commission based on tier
RestaurantApplicationSchema.virtual('effectiveCommission').get(function() {
    if (this.review?.commissionOverride) {
        return this.review.commissionOverride;
    }
    return this.commercialPackage?.commission;
});

// Method to calculate commission from tier
RestaurantApplicationSchema.statics.getCommissionForTier = function(tier) {
    const commissions = {
        basic: 25,
        standard: 22,
        premium: 18
    };
    return commissions[tier] || 25;
};

// Method to get features for tier
RestaurantApplicationSchema.statics.getFeaturesForTier = function(tier) {
    const features = {
        basic: [
            'Restaurant listing',
            'Order management',
            'Basic analytics',
            'Standard support'
        ],
        standard: [
            'All Basic features',
            'Featured listing',
            'Priority support',
            'Advanced analytics',
            'Menu optimization tips'
        ],
        premium: [
            'All Standard features',
            'Priority support 24/7',
            'Marketing support',
            'Custom promotions',
            'Dedicated account manager',
            'API access'
        ]
    };
    return features[tier] || features.basic;
};

// Method to check if step is complete
RestaurantApplicationSchema.methods.isStepComplete = function(step) {
    return this.completedSteps.includes(step);
};

// Method to mark step complete
RestaurantApplicationSchema.methods.completeStep = function(step) {
    if (!this.completedSteps.includes(step)) {
        this.completedSteps.push(step);
    }
    if (step < 4) {
        this.currentStep = step + 1;
    }
    return this.save();
};

// Method to submit application
RestaurantApplicationSchema.methods.submit = function() {
    this.status = 'submitted';
    this.submittedAt = new Date();
    return this.save();
};

// Method to approve application
RestaurantApplicationSchema.methods.approve = function(adminId, notes, commissionOverride) {
    this.status = 'approved';
    this.approvedAt = new Date();
    this.review = {
        reviewedBy: adminId,
        reviewedAt: new Date(),
        notes: notes,
        commissionOverride: commissionOverride
    };
    return this.save();
};

// Method to reject application
RestaurantApplicationSchema.methods.reject = function(adminId, reason, documentFeedback) {
    this.status = 'rejected';
    this.rejectedAt = new Date();
    this.review = {
        reviewedBy: adminId,
        reviewedAt: new Date(),
        rejectionReason: reason,
        documentFeedback: documentFeedback || []
    };
    return this.save();
};

module.exports = mongoose.model('RestaurantApplication', RestaurantApplicationSchema);
