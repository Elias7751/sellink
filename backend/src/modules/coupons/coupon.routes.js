const express = require('express');
const {
    getAllCoupons,
    createCouponAdmin,
    updateCouponAdmin,
    deleteCouponAdmin,
    getStoreCoupons,
    createStoreCoupon,
    updateStoreCoupon,
    validateCoupon
} = require('./coupon.controller');
const { protect, authorize, requirePermission } = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const { createCoupon: createCouponSchema, validateCoupon: validateCouponSchema } = require('./coupon.validation');

const router = express.Router();

// مسارات الإدارة (Admin)
router.route('/admin')
    .get(protect, authorize('admin'), requirePermission('coupons.manage'), getAllCoupons)
    .post(protect, authorize('admin'), requirePermission('coupons.manage'), validate(createCouponSchema), createCouponAdmin);

router.route('/admin/:id')
    .put(protect, authorize('admin'), requirePermission('coupons.manage'), updateCouponAdmin)
    .delete(protect, authorize('admin'), requirePermission('coupons.manage'), deleteCouponAdmin);

// مسارات التاجر (Store Owner)
router.route('/store')
    .get(protect, authorize('store_owner'), getStoreCoupons)
    .post(protect, authorize('store_owner'), validate(createCouponSchema), createStoreCoupon);
router.put('/store/:id', protect, authorize('store_owner'), updateStoreCoupon);

// مسارات عامة (Customers)
router.post('/validate', validate(validateCouponSchema), validateCoupon);

module.exports = router;
