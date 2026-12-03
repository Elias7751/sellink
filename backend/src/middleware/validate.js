const Joi = require('joi');
const ApiError = require('../utils/ApiError');

/**
 * Middleware factory for validating Express request objects (body, query, params) using Joi schemas.
 * @param {object|Joi.Schema} schema - Schema object containing keys for body, query, and/or params, or a direct Joi schema
 * @returns {Function} Express middleware function
 */
const validate = (schema) => (req, res, next) => {
    if (!schema) {
        return next();
    }

    const validSchema = {};
    ['params', 'query', 'body'].forEach((key) => {
        if (schema[key]) {
            validSchema[key] = schema[key];
        }
    });

    const schemaKeys = Object.keys(validSchema);

    if (schemaKeys.length > 0) {
        for (const key of schemaKeys) {
            const currentSchema = validSchema[key];
            const joiSchema = Joi.isSchema(currentSchema) ? currentSchema : Joi.object(currentSchema);
            const { error, value } = joiSchema.validate(req[key], {
                abortEarly: false,
                stripUnknown: false
            });

            if (error) {
                const errorMessage = error.details.map((detail) => detail.message.replace(/['"]/g, '')).join(', ');
                return next(new ApiError(400, errorMessage));
            }
            Object.assign(req[key], value);
        }
        return next();
    }

    // Direct Joi schema fallback for req.body
    const joiSchema = Joi.isSchema(schema) ? schema : Joi.object(schema);
    const { error, value } = joiSchema.validate(req.body, {
        abortEarly: false,
        stripUnknown: false
    });

    if (error) {
        const errorMessage = error.details.map((detail) => detail.message.replace(/['"]/g, '')).join(', ');
        return next(new ApiError(400, errorMessage));
    }

    Object.assign(req.body, value);
    return next();
};

module.exports = validate;
