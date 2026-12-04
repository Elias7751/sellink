const express = require('express');
const {
    createOffer,
    getActiveOffers,
    getMyOffers,
    updateOffer,
    deleteOffer
} = require('./offer.controller');
const { protect } = require('../../middleware/auth');
const { cacheMiddleware } = require('../../middleware/cache');
const validate = require('../../middleware/validate');
const { validateCoupon } = require('../coupons/coupon.controller');
const { validateCoupon: validateCouponSchema } = require('../coupons/coupon.validation');

const router = express.Router();

// مسار متوافق للتحقق من الكوبون عبر /offers/coupons/validate
router.post('/coupons/validate', validate(validateCouponSchema), validateCoupon);

// مسارات العروض
router.get('/my-offers', protect, getMyOffers);

router.route('/')
    .get(cacheMiddleware(120), getActiveOffers)
    .post(protect, createOffer);

router.route('/:id')
    .put(protect, updateOffer)
    .delete(protect, deleteOffer);

module.exports = router;
