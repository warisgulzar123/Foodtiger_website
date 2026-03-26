const Banner = require('../models/Banner');
const Promotion = require('../models/Promotion');
const ErrorResponse = require('../utils/ErrorResponse');
const cloudinary = require('cloudinary').v2;

// ============ BANNER CONTROLLERS ============

// @desc    Get all banners
// @route   GET /api/admin/banners
// @access  Private/Admin
exports.getBanners = async (req, res, next) => {
    try {
        const banners = await Banner.find()
            .populate('linkedRestaurant', 'name slug')
            .sort({ order: 1, createdAt: -1 });

        res.status(200).json({
            success: true,
            count: banners.length,
            data: banners
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get single banner
// @route   GET /api/admin/banners/:id
// @access  Private/Admin
exports.getBanner = async (req, res, next) => {
    try {
        const banner = await Banner.findById(req.params.id)
            .populate('linkedRestaurant', 'name slug');

        if (!banner) {
            return res.status(404).json({
                success: false,
                error: 'Banner not found'
            });
        }

        res.status(200).json({
            success: true,
            data: banner
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Create banner
// @route   POST /api/admin/banners
// @access  Private/Admin
exports.createBanner = async (req, res, next) => {
    try {
        const { title, subtitle, image, link, linkType, linkedRestaurant, order, startDate, endDate } = req.body;

        // Validate required fields
        if (!title || !image?.url) {
            return res.status(400).json({
                success: false,
                error: 'Title and image are required'
            });
        }

        const banner = await Banner.create({
            title,
            subtitle,
            image,
            link,
            linkType: linkType || 'none',
            linkedRestaurant,
            order: order || 0,
            startDate,
            endDate,
            isActive: true,
            createdBy: req.user.id
        });

        res.status(201).json({
            success: true,
            data: banner
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Update banner
// @route   PUT /api/admin/banners/:id
// @access  Private/Admin
exports.updateBanner = async (req, res, next) => {
    try {
        const { title, subtitle, image, link, linkType, linkedRestaurant, order, isActive, startDate, endDate } = req.body;

        const banner = await Banner.findByIdAndUpdate(
            req.params.id,
            {
                title,
                subtitle,
                image,
                link,
                linkType,
                linkedRestaurant,
                order,
                isActive,
                startDate,
                endDate
            },
            { new: true, runValidators: true }
        );

        if (!banner) {
            return res.status(404).json({
                success: false,
                error: 'Banner not found'
            });
        }

        res.status(200).json({
            success: true,
            data: banner
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete banner
// @route   DELETE /api/admin/banners/:id
// @access  Private/Admin
exports.deleteBanner = async (req, res, next) => {
    try {
        const banner = await Banner.findById(req.params.id);

        if (!banner) {
            return res.status(404).json({
                success: false,
                error: 'Banner not found'
            });
        }

        // Delete image from Cloudinary
        if (banner.image?.publicId) {
            try {
                await cloudinary.uploader.destroy(banner.image.publicId);
            } catch (cloudErr) {
                console.error('Error deleting image from Cloudinary:', cloudErr);
            }
        }

        await banner.deleteOne();

        res.status(200).json({
            success: true,
            message: 'Banner deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Toggle banner active status
// @route   PUT /api/admin/banners/:id/toggle
// @access  Private/Admin
exports.toggleBanner = async (req, res, next) => {
    try {
        const banner = await Banner.findById(req.params.id);

        if (!banner) {
            return res.status(404).json({
                success: false,
                error: 'Banner not found'
            });
        }

        banner.isActive = !banner.isActive;
        await banner.save();

        res.status(200).json({
            success: true,
            data: banner
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Upload banner image
// @route   POST /api/admin/banners/upload-image
// @access  Private/Admin
exports.uploadBannerImage = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'No image uploaded'
            });
        }

        console.log('📤 Processing banner image upload...');

        // Convert buffer to base64 data URI for Cloudinary
        const b64 = Buffer.from(req.file.buffer).toString('base64');
        const dataURI = `data:${req.file.mimetype};base64,${b64}`;

        // Upload to Cloudinary
        const result = await cloudinary.uploader.upload(dataURI, {
            folder: 'foodtiger/banners',
            transformation: [
                { width: 1200, height: 400, crop: 'fill' },
                { quality: 'auto' }
            ]
        });

        console.log(`✅ Banner image uploaded: ${result.secure_url}`);

        res.status(200).json({
            success: true,
            data: {
                url: result.secure_url,
                publicId: result.public_id
            }
        });
    } catch (error) {
        console.error('❌ Banner image upload error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Failed to upload image'
        });
    }
};

// ============ PROMOTION CONTROLLERS ============

// @desc    Get all promotions
// @route   GET /api/admin/promos
// @access  Private/Admin
exports.getPromotions = async (req, res, next) => {
    try {
        const promotions = await Promotion.find()
            .populate('restaurants', 'name slug')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: promotions.length,
            data: promotions
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get single promotion
// @route   GET /api/admin/promos/:id
// @access  Private/Admin
exports.getPromotion = async (req, res, next) => {
    try {
        const promotion = await Promotion.findById(req.params.id)
            .populate('restaurants', 'name slug');

        if (!promotion) {
            return res.status(404).json({
                success: false,
                error: 'Promotion not found'
            });
        }

        res.status(200).json({
            success: true,
            data: promotion
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Create promotion
// @route   POST /api/admin/promos
// @access  Private/Admin
exports.createPromotion = async (req, res, next) => {
    try {
        const { 
            code, 
            title, 
            description, 
            type, 
            value, 
            minOrderAmount, 
            maxDiscount, 
            usageLimit, 
            perUserLimit,
            validFrom, 
            validUntil, 
            applicableTo, 
            restaurants 
        } = req.body;

        // Validate required fields
        if (!code || !title || !type || !validFrom || !validUntil) {
            return res.status(400).json({
                success: false,
                error: 'Code, title, type, validFrom, and validUntil are required'
            });
        }

        // Check if code already exists
        const existingPromo = await Promotion.findOne({ code: code.toUpperCase() });
        if (existingPromo) {
            return res.status(400).json({
                success: false,
                error: 'Promo code already exists'
            });
        }

        const promotion = await Promotion.create({
            code: code.toUpperCase(),
            title,
            description,
            type,
            value: type === 'free_delivery' ? 0 : value,
            minOrderAmount: minOrderAmount || 0,
            maxDiscount,
            usageLimit,
            perUserLimit: perUserLimit || 1,
            validFrom,
            validUntil,
            applicableTo: applicableTo || 'all',
            restaurants,
            isActive: true,
            createdBy: req.user.id
        });

        res.status(201).json({
            success: true,
            data: promotion
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Update promotion
// @route   PUT /api/admin/promos/:id
// @access  Private/Admin
exports.updatePromotion = async (req, res, next) => {
    try {
        const promotion = await Promotion.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );

        if (!promotion) {
            return res.status(404).json({
                success: false,
                error: 'Promotion not found'
            });
        }

        res.status(200).json({
            success: true,
            data: promotion
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Toggle promotion active status
// @route   PUT /api/admin/promos/:id/toggle
// @access  Private/Admin
exports.togglePromotion = async (req, res, next) => {
    try {
        const promotion = await Promotion.findById(req.params.id);

        if (!promotion) {
            return res.status(404).json({
                success: false,
                error: 'Promotion not found'
            });
        }

        promotion.isActive = !promotion.isActive;
        await promotion.save();

        res.status(200).json({
            success: true,
            data: promotion
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete promotion
// @route   DELETE /api/admin/promos/:id
// @access  Private/Admin
exports.deletePromotion = async (req, res, next) => {
    try {
        const promotion = await Promotion.findById(req.params.id);

        if (!promotion) {
            return res.status(404).json({
                success: false,
                error: 'Promotion not found'
            });
        }

        await promotion.deleteOne();

        res.status(200).json({
            success: true,
            message: 'Promotion deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Generate random promo code
// @route   GET /api/admin/promos/generate-code
// @access  Private/Admin
exports.generatePromoCode = async (req, res, next) => {
    try {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let code;
        let exists = true;

        // Generate unique code
        while (exists) {
            code = 'TIGER';
            for (let i = 0; i < 6; i++) {
                code += chars.charAt(Math.floor(Math.random() * chars.length));
            }
            
            const existing = await Promotion.findOne({ code });
            exists = !!existing;
        }

        res.status(200).json({
            success: true,
            data: { code }
        });
    } catch (error) {
        next(error);
    }
};
