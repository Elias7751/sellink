const Joi = require('joi');

const addToCart = {
    body: Joi.object().keys({
        productId: Joi.string().required().messages({
            'string.empty': 'معرف المنتج مطلوب',
            'any.required': 'معرف المنتج مطلوب'
        }),
        quantity: Joi.number().integer().min(1).default(1).messages({
            'number.min': 'الكمية يجب أن تكون 1 على الأقل'
        })
    }).unknown(true)
};

const createOrder = {
    body: Joi.object().keys({
        deliveryAddress: Joi.alternatives().try(
            Joi.string().trim().min(4),
            Joi.object().min(1)
        ).required().messages({
            'string.empty': 'عنوان التوصيل مطلوب',
            'string.min': 'يرجى إدخال عنوان توصيل واضح',
            'any.required': 'عنوان التوصيل مطلوب'
        }),
        paymentMethod: Joi.string().valid('cash_on_delivery', 'whatsapp_transfer', 'wallet', 'bank_transfer').optional(),
        couponCode: Joi.string().trim().allow(null, '').optional(),
        notes: Joi.string().trim().allow(null, '').optional()
    }).unknown(true)
};

const updateOrderStatus = {
    body: Joi.object().keys({
        status: Joi.string()
            .valid('pending', 'accepted', 'preparing', 'on_the_way', 'delivered', 'cancelled')
            .required()
            .messages({
                'any.only': 'حالة الطلب غير صالحة',
                'any.required': 'حالة الطلب مطلوبة'
            })
    }).unknown(true)
};

module.exports = {
    addToCart,
    createOrder,
    updateOrderStatus
};
