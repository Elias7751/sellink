const express = require('express');
const {
    getPaymentMethods,
    getAdminPaymentMethods,
    createPaymentMethod,
    updatePaymentMethod,
    deletePaymentMethod
} = require('./paymentMethod.controller');
const { protect, authorize, requirePermission } = require('../../middleware/auth');
const { cacheMiddleware } = require('../../middleware/cache');

const router = express.Router();

router.route('/')
    .get(cacheMiddleware(120), getPaymentMethods)
    .post(protect, authorize('admin'), requirePermission('settings.manage'), createPaymentMethod);

router.get('/admin', protect, authorize('admin'), requirePermission('settings.manage'), getAdminPaymentMethods);

router.route('/:id')
    .put(protect, authorize('admin'), requirePermission('settings.manage'), updatePaymentMethod)
    .delete(protect, authorize('admin'), requirePermission('settings.manage'), deletePaymentMethod);

module.exports = router;
