const express = require('express');
const rateLimit = require('express-rate-limit');
const { register, login, getMe, deleteAccount, updateFcmToken, changePassword, forgotPassword, resetPassword } = require('./auth.controller');
const { protect } = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const authValidation = require('./auth.validation');

const router = express.Router();

// تحديد معدل محاولات الدخول والتسجيل لمنع هجمات التخمين (Brute-force)
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: 'تم تجاوز الحد المسموح لمحاولات الدخول، يرجى المحاولة مرة أخرى بعد 15 دقيقة'
    }
});

// مسارات عامة (Public Routes)
router.post('/register', authLimiter, validate(authValidation.register), register);
router.post('/login', authLimiter, validate(authValidation.login), login);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);

// مسارات محمية (Protected Routes)
router.get('/me', protect, getMe);
router.delete('/delete-account', protect, deleteAccount);
router.put('/update-fcm-token', protect, updateFcmToken);
router.put('/change-password', protect, changePassword);

module.exports = router;
