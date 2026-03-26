const mongoose = require('mongoose');

const restaurantSchema = new mongoose.Schema(
    {
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        name: {
            type: String,
            required: [true, 'Please add a restaurant name'],
            trim: true,
            maxlength: [100, 'Name cannot exceed 100 characters'],
        },
        description: {
            type: String,
            required: [true, 'Please add a description'],
            maxlength: [500, 'Description cannot exceed 500 characters'],
        },
        cuisine: {
            type: [String],
            required: [true, 'Please add at least one cuisine'],
        },
        phoneNumber: {
            type: String,
            required: [true, 'Please add a phone number'],
        },
        businessEmail: {
            type: String,
            required: [true, 'Please add a business email'],
            unique: true,
        },
        taxId: String,
        address: {
            type: String,
            required: [true, 'Please add an address'],
        },
        city: {
            type: String,
            required: [true, 'Please add a city'],
        },
        location: {
            type: {
                type: String,
                enum: ['Point'],
                required: true,
                default: 'Point',
            },
            coordinates: {
                type: [Number], // [longitude, latitude]
                required: true,
            },
        },
        coverImage: {
            public_id: String,
            url: {
                type: String,
                default: 'https://res.cloudinary.com/demo/image/upload/v1/restaurants/default-cover.jpg',
            },
        },
        logo: {
            public_id: String,
            url: {
                type: String,
                default: 'https://res.cloudinary.com/demo/image/upload/v1/restaurants/default-logo.png',
            },
        },
        // Enhanced Opening Hours with multiple time slots per day
        openingHours: {
            monday: {
                isOpen: { type: Boolean, default: true },
                slots: [{
                    open: { type: String, default: '09:00' },
                    close: { type: String, default: '23:00' }
                }]
            },
            tuesday: {
                isOpen: { type: Boolean, default: true },
                slots: [{
                    open: { type: String, default: '09:00' },
                    close: { type: String, default: '23:00' }
                }]
            },
            wednesday: {
                isOpen: { type: Boolean, default: true },
                slots: [{
                    open: { type: String, default: '09:00' },
                    close: { type: String, default: '23:00' }
                }]
            },
            thursday: {
                isOpen: { type: Boolean, default: true },
                slots: [{
                    open: { type: String, default: '09:00' },
                    close: { type: String, default: '23:00' }
                }]
            },
            friday: {
                isOpen: { type: Boolean, default: true },
                slots: [{
                    open: { type: String, default: '09:00' },
                    close: { type: String, default: '23:00' }
                }]
            },
            saturday: {
                isOpen: { type: Boolean, default: true },
                slots: [{
                    open: { type: String, default: '09:00' },
                    close: { type: String, default: '23:00' }
                }]
            },
            sunday: {
                isOpen: { type: Boolean, default: true },
                slots: [{
                    open: { type: String, default: '09:00' },
                    close: { type: String, default: '23:00' }
                }]
            }
        },
        // Special hours for holidays/events
        specialHours: [{
            date: { type: Date },
            isOpen: { type: Boolean, default: true },
            slots: [{
                open: String,
                close: String
            }],
            reason: String
        }],
        deliveryTime: {
            type: String,
            default: '30-45 min',
        },
        deliveryFee: {
            type: Number,
            default: 50,
        },
        minimumOrder: {
            type: Number,
            default: 200,
        },
        // Delivery settings
        deliverySettings: {
            deliveryFee: { type: Number, default: 50 },
            minOrderAmount: { type: Number, default: 200 },
            maxDeliveryDistance: { type: Number, default: 10 }, // km
            estimatedDeliveryTime: { type: Number, default: 45 }, // minutes
            freeDeliveryThreshold: { type: Number, default: 1000 } // Rs.
        },
        // Notification settings
        notificationSettings: {
            newOrderSound: { type: Boolean, default: true },
            newOrderBrowser: { type: Boolean, default: true },
            orderUpdateEmail: { type: Boolean, default: true },
            dailyReportEmail: { type: Boolean, default: false },
            marketingEmails: { type: Boolean, default: false }
        },
        averageRating: {
            type: Number,
            min: [0, 'Rating must be at least 0'],
            max: [5, 'Rating cannot exceed 5'],
            default: 0,
        },
        totalReviews: {
            type: Number,
            default: 0,
        },
        isOpen: {
            type: Boolean,
            default: true,
        },
        isApproved: {
            type: Boolean,
            default: false,
        },
        status: {
            type: String,
            enum: ['draft', 'pending', 'approved', 'rejected', 'suspended'],
            default: 'draft',
        },
        // Track if onboarding steps are completed
        onboardingCompleted: {
            type: Boolean,
            default: false,
        },
        rejectionReason: {
            type: String,
            default: null,
        },
        documents: {
            registrationCertificate: String, // Cloudinary URL
            ownerIdFront: String,
            ownerIdBack: String,
            menuFile: String,
        },
        bankDetails: {
            accountTitle: String,
            accountNumber: String,
            bankName: String,
            iban: String,
        },
        commissionTier: {
            type: String,
            enum: ['basic', 'standard', 'premium'],
            default: 'basic',
        },
        commission: {
            type: Number,
            default: 15,
        },
        tags: [String], // e.g. "Pure Veg", "Offers"
        priceRange: {
            type: Number, // 1 to 4 ($ to $$$$)
            min: 1,
            max: 4,
            default: 2,
        },
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

// Create 2dsphere index for geospatial queries
restaurantSchema.index({ location: '2dsphere' });
// Index for search/filter
restaurantSchema.index({ name: 'text', cuisine: 'text' });
restaurantSchema.index({ averageRating: -1 });

module.exports = mongoose.model('Restaurant', restaurantSchema);
