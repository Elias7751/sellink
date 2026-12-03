const Joi = require('joi');

const createProduct = {
    body: Joi.object().keys({
        name: Joi.string().trim().min(2).required().messages({
            'string.empty': 'اسم المنتج مطلوب',
            'string.min': 'اسم المنتج يجب أن لا يقل عن حرفين',
            'any.required': 'اسم المنتج مطلوب'
        }),
        price: Joi.number().positive().required().messages({
            'number.base': 'السعر يجب أن يكون رقماً',
            'number.positive': 'السعر يجب أن يكون أكبر من الصفر',
            'any.required': 'سعر المنتج مطلوب'
        }),
        discountPrice: Joi.number().min(0).less(Joi.ref('price')).allow(null).optional().messages({
            'number.min': 'سعر الخصم لا يمكن أن يكون سالباً',
            'number.less': 'سعر الخصم يجب أن يكون أقل من السعر الأصلي'
        }),
        stock: Joi.number().integer().min(0).default(0).optional().messages({
            'number.min': 'الكمية في المخزون لا يمكن أن تكون سالبة'
        })
    }).unknown(true)
};

const updateProduct = {
    body: Joi.object().keys({
        name: Joi.string().trim().min(2).optional(),
        price: Joi.number().positive().optional().messages({
            'number.positive': 'السعر يجب أن يكون أكبر من الصفر'
        }),
        discountPrice: Joi.number().min(0).allow(null).optional(),
        stock: Joi.number().integer().min(0).optional()
    }).unknown(true)
};

module.exports = {
    createProduct,
    updateProduct
};
