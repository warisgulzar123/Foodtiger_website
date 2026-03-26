// In models/User.js, we need to temporarily update it to support the new Restaurant structure.
// The user asked to keep the Restaurant Model in a "Separate collection with 2dsphere index".
// The existing User model has `restaurantInfo` which we should now remove/ignore for Restaurant entities, 
// or simply keep it for legacy compatibility. For this phase, we'll keep User untouched but know that 
// Restaurant is a separate model entirely representing the Restaurant Shop.

const Joi = require('joi');

exports.restaurantQuerySchema = Joi.object({
    lat: Joi.number().min(-90).max(90),
    lng: Joi.number().min(-180).max(180),
    maxDistance: Joi.number().min(0).default(10), // in km
    page: Joi.number().min(1).default(1),
    limit: Joi.number().min(1).max(50).default(10),
    keyword: Joi.string().allow(''),
    cuisine: Joi.string().allow(''),
    rating: Joi.number().min(1).max(5),
    sort: Joi.string().valid('rating', 'deliveryTime', 'distance', 'popular').default('distance'),
});

exports.orderSchema = Joi.object({
    restaurantId: Joi.string().required(),
    items: Joi.array().items(
        Joi.object({
            categoryId: Joi.string().required(),
            itemId: Joi.string().required(),
            quantity: Joi.number().min(1).required(),
            customizations: Joi.array().items(Joi.any()),
            specialInstructions: Joi.string().allow(''),
        })
    ).min(1).required(),
    deliveryAddress: Joi.object({
        label: Joi.string(),
        address: Joi.string().required(),
        city: Joi.string().required(),
        lat: Joi.number().required(),
        lng: Joi.number().required(),
    }).required(),
    paymentMethod: Joi.string().valid('cod', 'card', 'jazzcash').required(),
});
