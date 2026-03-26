const ErrorResponse = require('../utils/ErrorResponse');

const validate = (schema) => {
    return (req, res, next) => {
        const { error } = schema.validate(req.body, {
            abortEarly: false,
            allowUnknown: true,
            stripUnknown: true,
        });

        if (error) {
            const message = error.details.map((detail) => detail.message).join(', ');
            return next(new ErrorResponse(message, 400));
        }

        next();
    };
};

module.exports = validate;
