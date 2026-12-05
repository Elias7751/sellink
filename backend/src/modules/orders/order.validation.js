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
        paymentMethodId: Joi.string().trim().allow(null, '').optional(),
        paymentMethodName: Joi.string().trim().allow(null, '').optional(),
        paymentReceiptUrl: Joi.string().trim().allow(null, '').optional(),
        paymentReference: Joi.string().trim().allow(null, '').optional(),
        couponCode: Joi.string().trim().allow(null, '').optional(),
        notes: Joi.string().trim().allow(null, '').optional()
    }).unknown(true)
};

const updatePaymentReceipt = {
    body: Joi.object().keys({
        paymentMethodId: Joi.string().trim().allow(null, '').optional(),
        paymentMethodName: Joi.string().trim().allow(null, '').optional(),
        paymentReceiptUrl: Joi.string().trim().allow(null, '').optional(),
        paymentReference: Joi.string().trim().allow(null, '').optional()
    }).or('paymentReceiptUrl', 'paymentReference').messages({
        'object.missing': 'يرجى إرفاق صورة الإيصال أو رقم العملية المرجعي'
    })
};

const verifyPayment = {
    body: Joi.object().keys({
        paymentStatus: Joi.string().valid('verified', 'rejected', 'pending_verification', 'unpaid').required().messages({
            'any.only': 'حالة تأكيد الدفع غير صالحة',
            'any.required': 'حالة تأكيد الدفع مطلوبة'
        }),
        paymentNote: Joi.string().trim().allow(null, '').optional()
    })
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
    updateOrderStatus,
    updatePaymentReceipt,
    verifyPayment
};
