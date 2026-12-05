const express = require('express');
const { addToCart, getCart, clearCart } = require('./cart.controller');
const {
    createOrder,
    getMyOrders,
    updateOrderStatus,
    getWhatsAppLink,
    getStoreOrders,
    getOrderById,
    createLead,
    assignOrderDriver,
    submitPaymentReceipt,
    verifyOrderPayment
} = require('./order.controller');
const { protect } = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const {
    addToCart: addToCartSchema,
    createOrder: createOrderSchema,
    updateOrderStatus: updateStatusSchema,
    updatePaymentReceipt: updatePaymentReceiptSchema,
    verifyPayment: verifyPaymentSchema
} = require('./order.validation');

const router = express.Router();

// مسارات السلة
router.route('/cart')
    .get(protect, getCart)
    .post(protect, validate(addToCartSchema), addToCart)
    .delete(protect, clearCart);

// مسارات الطلبات
router.route('/orders')
    .post(protect, validate(createOrderSchema), createOrder);

router.route('/orders/lead')
    .post(protect, createLead);

router.route('/orders/my')
    .get(protect, getMyOrders);

router.route('/orders/store')
    .get(protect, getStoreOrders);

router.route('/orders/:id/whatsapp-link')
    .get(protect, getWhatsAppLink);

router.route('/orders/:id')
    .get(protect, getOrderById);

router.route('/orders/:id/status')
    .put(protect, validate(updateStatusSchema), updateOrderStatus);
router.put('/orders/:id/payment-receipt', protect, validate(updatePaymentReceiptSchema), submitPaymentReceipt);
router.put('/orders/:id/verify-payment', protect, validate(verifyPaymentSchema), verifyOrderPayment);
router.put('/orders/:id/assign-driver', protect, assignOrderDriver);

module.exports = router;
