const Joi = require('joi');

const createStore = {
    body: Joi.object().keys({
        nameAr: Joi.string().trim().min(2).required().messages({
            'string.empty': 'اسم المتجر بالعربي مطلوب',
            'string.min': 'اسم المتجر يجب أن لا يقل عن حرفين',
            'any.required': 'اسم المتجر بالعربي مطلوب'
        }),
        nameEn: Joi.string().trim().min(2).required().messages({
            'string.empty': 'اسم المتجر بالإنجليزي مطلوب',
            'string.min': 'اسم المتجر بالإنجليزي يجب أن لا يقل عن حرفين',
            'any.required': 'اسم المتجر بالإنجليزي مطلوب'
        }),
        whatsappNumber: Joi.string().trim().required().messages({
            'string.empty': 'رقم الواتساب مطلوب',
            'any.required': 'رقم الواتساب مطلوب'
        }),
        minOrderAmount: Joi.number().min(0).optional().messages({
            'number.min': 'الحد الأدنى للطلب لا يمكن أن يكون سالباً'
        }),
        deliveryFee: Joi.number().min(0).optional().messages({
            'number.min': 'رسوم التوصيل لا يمكن أن تكون سالبة'
        })
    }).unknown(true)
};

module.exports = {
    createStore
};
