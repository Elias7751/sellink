const Joi = require('joi');

const createCoupon = {
    body: Joi.object().keys({
        code: Joi.string().trim().min(3).max(30).required().messages({
            'string.empty': 'كود الكوبون مطلوب',
            'string.min': 'كود الكوبون يجب أن لا يقل عن 3 أحرف',
            'any.required': 'كود الكوبون مطلوب'
        }),
        discountType: Joi.string().valid('fixed', 'percentage').required().messages({
            'any.only': 'نوع الخصم يجب أن يكون fixed أو percentage',
            'any.required': 'نوع الخصم مطلوب'
        }),
        discountValue: Joi.number().positive().required().messages({
            'number.positive': 'قيمة الخصم يجب أن تكون أكبر من الصفر',
            'any.required': 'قيمة الخصم مطلوبة'
        })
    }).unknown(true)
};

const validateCoupon = {
    body: Joi.object().keys({
        code: Joi.string().trim().required().messages({
            'string.empty': 'يرجى إدخال كود الكوبون',
            'any.required': 'يرجى إدخال كود الكوبون'
        })
    }).unknown(true)
};

module.exports = {
    createCoupon,
    validateCoupon
};
