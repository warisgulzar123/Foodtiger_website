const Joi = require('joi');

exports.registerSchema = Joi.object({
    name: Joi.string().trim().min(2).max(50).required().messages({
        'string.empty': 'Name is required',
        'string.min': 'Name must be at least 2 characters',
        'string.max': 'Name cannot exceed 50 characters',
    }),
    email: Joi.string().email().required().messages({
        'string.email': 'Please enter a valid email',
        'string.empty': 'Email is required',
    }),
    password: Joi.string().min(6).required().messages({
        'string.min': 'Password must be at least 6 characters',
        'string.empty': 'Password is required',
    }),
    phone: Joi.string().pattern(/^\+?[\d\s-]{10,15}$/).optional().messages({
        'string.pattern.base': 'Please enter a valid phone number',
    }),
    role: Joi.string().valid('customer', 'restaurant', 'rider').default('customer'),
    // Restaurant fields
    restaurantName: Joi.string().when('role', {
        is: 'restaurant',
        then: Joi.required(),
        otherwise: Joi.optional(),
    }),
    cuisine: Joi.array().items(Joi.string()).optional(),
    address: Joi.string().optional(),
    city: Joi.string().optional(),
});

exports.loginSchema = Joi.object({
    email: Joi.string().email().required().messages({
        'string.email': 'Please enter a valid email',
        'string.empty': 'Email is required',
    }),
    password: Joi.string().required().messages({
        'string.empty': 'Password is required',
    }),
});

exports.forgotPasswordSchema = Joi.object({
    email: Joi.string().email().required().messages({
        'string.email': 'Please enter a valid email',
        'string.empty': 'Email is required',
    }),
});

exports.resetPasswordSchema = Joi.object({
    password: Joi.string().min(6).required().messages({
        'string.min': 'Password must be at least 6 characters',
        'string.empty': 'Password is required',
    }),
});

exports.updateProfileSchema = Joi.object({
    name: Joi.string().trim().min(2).max(50).optional(),
    phone: Joi.string().pattern(/^\+?[\d\s-]{10,15}$/).optional(),
});

exports.updatePasswordSchema = Joi.object({
    currentPassword: Joi.string().required().messages({
        'string.empty': 'Current password is required',
    }),
    newPassword: Joi.string().min(6).required().messages({
        'string.min': 'New password must be at least 6 characters',
        'string.empty': 'New password is required',
    }),
});
