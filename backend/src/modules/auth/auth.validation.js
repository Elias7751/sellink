const Joi = require('joi');

const register = {
    body: Joi.object().keys({
        fullName: Joi.string().trim().required().messages({
            'string.empty': 'الاسم الكامل مطلوب',
            'any.required': 'الاسم الكامل مطلوب'
        }),
        phone: Joi.string().trim().required().messages({
            'string.empty': 'رقم الهاتف مطلوب',
            'any.required': 'رقم الهاتف مطلوب'
        }),
        email: Joi.string().email().trim().allow(null, '').optional().messages({
            'string.email': 'صيغة البريد الإلكتروني غير صحيحة'
        }),
        password: Joi.string().min(6).required().messages({
            'string.empty': 'كلمة المرور مطلوبة',
            'string.min': 'كلمة المرور يجب أن لا تقل عن 6 أحرف',
            'any.required': 'كلمة المرور مطلوبة'
        }),
        role: Joi.string().valid('customer', 'store_owner').default('customer').optional(),
        city: Joi.string().allow(null, '').optional(),
        area: Joi.string().allow(null, '').optional(),
        addressDetails: Joi.string().allow(null, '').optional()
    }).unknown(true)
};

const login = {
    body: Joi.object().keys({
        phone: Joi.string().trim().required().messages({
            'string.empty': 'رقم الهاتف مطلوب',
            'any.required': 'رقم الهاتف مطلوب'
        }),
        password: Joi.string().required().messages({
            'string.empty': 'كلمة المرور مطلوبة',
            'any.required': 'كلمة المرور مطلوبة'
        })
    }).unknown(true)
};

module.exports = {
    register,
    login
};
