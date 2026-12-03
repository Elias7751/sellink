const User = require('../users/user.model');
const ApiError = require('../../utils/ApiError');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const jwt = require('jsonwebtoken');

// دالة مساعدة لتوليد الـ JWT Token
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '30d'
    });
};

// @desc    تسجيل مستخدم جديد
// @route   POST /api/v1/auth/register
// @access  Public
exports.register = asyncHandler(async (req, res, next) => {
    const { fullName, phone, email, password, role, city, area, addressDetails } = req.body;
    const safeRole = role === 'store_owner' ? 'store_owner' : 'customer';
    const Setting = require('../settings/setting.model');

    // التحقق من مفاتيح التحكم الشاملة بالتسجيل
    const regSettings = await Setting.findAll({
        where: { key: ['enableRegistration', 'allowMerchantRegistration'] }
    });
    const settingsMap = Object.fromEntries(regSettings.map((s) => [s.key, s.value]));
    if (settingsMap.enableRegistration === 'false') {
        return next(new ApiError(403, 'التسجيل متوقف مؤقتاً من قِبل إدارة المنصة'));
    }
    if ((safeRole === 'store_owner') && settingsMap.allowMerchantRegistration === 'false') {
        return next(new ApiError(403, 'تسجيل التجار الجدد متوقف مؤقتاً من قِبل إدارة المنصة'));
    }

    // التحقق من أن رقم الهاتف غير مسجل مسبقاً
    const existingUser = await User.findOne({ where: { phone } });
    if (existingUser) {
        return next(new ApiError(400, 'رقم الهاتف هذا مسجل بالفعل'));
    }

    // إذا تم إدخال بريد إلكتروني، نتحقق من عدم تكراره
    const normalizedEmail = email && String(email).trim() ? String(email).trim() : null;
    if (normalizedEmail) {
        const existingEmail = await User.findOne({ where: { email: normalizedEmail } });
        if (existingEmail) {
            return next(new ApiError(400, 'البريد الإلكتروني هذا مسجل بالفعل'));
        }
    }

    // إنشاء المستخدم
    const user = await User.create({
        fullName,
        phone,
        email: normalizedEmail,
        password,
        role: safeRole,
        city,
        area,
        addressDetails
    });

    // توليد التوكن
    const token = generateToken(user.id);

    // تسجيل في السجلات
    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: user.id,
        action: 'تسجيل حساب جديد',
        targetType: 'user',
        targetId: user.id,
        details: `تم تسجيل حساب جديد باسم ${user.fullName} ودور ${user.role === 'store_owner' ? 'تاجر' : 'عميل'}`,
        req
    });

    // إرسال بريد ترحيبي آلي إذا تم إدخال البريد الإلكتروني
    if (user.email) {
        const { sendEmail } = require('../../services/email.service');
        sendEmail({
            to: user.email,
            subject: 'مرحباً بك في منصة Sellink',
            text: `مرحباً ${user.fullName}، تم إنشاء حسابك في منصة Sellink بنجاح.`,
            html: `<div dir="rtl" style="font-family:sans-serif;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">
                <h2 style="color:#059669;">مرحباً ${user.fullName} في Sellink</h2>
                <p>تم إنشاء حسابك بنجاح، يمكنك الآن تسجيل الدخول والاستفادة من جميع خدمات المنصة.</p>
            </div>`
        }).catch(() => {});
    }

    // إزالة كلمة المرور من الكائن الراجع
    const userResponse = user.toJSON();
    delete userResponse.password;

    res.status(201).json(
        new ApiResponse(201, { user: userResponse, token }, 'تم تسجيل الحساب بنجاح')
    );
});

// @desc    تسجيل الدخول
// @route   POST /api/v1/auth/login
// @access  Public
exports.login = asyncHandler(async (req, res, next) => {
    const { phone, password } = req.body;

    // التحقق من المدخلات
    if (!phone || !password) {
        return next(new ApiError(400, 'يرجى إدخال رقم الهاتف وكلمة المرور'));
    }

    // البحث عن المستخدم بكلمة المرور (باستخدام scope مع كلمة المرور)
    const user = await User.scope('withPassword').findOne({ where: { phone } });

    if (!user || !(await user.comparePassword(password))) {
        const { logAction } = require('../auditLogs/auditLog.service');
        await logAction({
            userId: user ? user.id : null,
            action: 'محاولة دخول فاشلة',
            targetType: 'auth',
            targetId: phone,
            details: `محاولة تسجيل دخول فاشلة لرقم الهاتف ${phone}`,
            severity: 'warning',
            req
        });
        return next(new ApiError(401, 'رقم الهاتف أو كلمة المرور غير صحيحة'));
    }

    if (user.status === 'blocked') {
        return next(new ApiError(403, 'هذا الحساب محظور، يرجى التواصل مع الدعم الفني'));
    }

    // توليد التوكن
    const token = generateToken(user.id);

    // تسجيل في السجلات
    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: user.id,
        action: 'تسجيل الدخول',
        targetType: 'user',
        targetId: user.id,
        details: `تم تسجيل الدخول بنجاح للمستخدم ${user.fullName}`,
        req
    });

    const userResponse = user.toJSON();
    delete userResponse.password;

    res.status(200).json(
        new ApiResponse(200, { user: userResponse, token }, 'تم تسجيل الدخول بنجاح')
    );
});

// @desc    الحصول على بيانات المستخدم الحالي
// @route   GET /api/v1/auth/me
// @access  Private
exports.getMe = asyncHandler(async (req, res, next) => {
    const user = await User.findByPk(req.user.id);
    res.status(200).json(
        new ApiResponse(200, user, 'تم جلب بيانات المستخدم بنجاح')
    );
});

// @desc    حذف الحساب
// @route   DELETE /api/v1/auth/delete-account
// @access  Private
exports.deleteAccount = asyncHandler(async (req, res, next) => {
    const user = await User.findByPk(req.user.id);
    if (!user) {
        return next(new ApiError(404, 'المستخدم غير موجود'));
    }

    // تسجيل في السجلات
    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: user.id,
        action: 'حذف الحساب',
        targetType: 'user',
        targetId: user.id,
        details: `قام المستخدم ${user.fullName} بحذف حسابه نهائياً`,
        req
    });

    await user.destroy();

    res.status(200).json(
        new ApiResponse(200, null, 'تم حذف الحساب بنجاح')
    );
});

// @desc    تحديث توكن الإشعارات
// @route   PUT /api/v1/auth/update-fcm-token
// @access  Private
exports.updateFcmToken = asyncHandler(async (req, res, next) => {
    const { fcmToken } = req.body;

    if (!fcmToken) {
        return next(new ApiError(400, 'يرجى توفير توكن الإشعارات'));
    }

    const user = await User.findByPk(req.user.id);
    if (!user) {
        return next(new ApiError(404, 'المستخدم غير موجود'));
    }

    user.fcmToken = fcmToken;
    await user.save();

    res.status(200).json(
        new ApiResponse(200, null, 'تم تحديث توكن الإشعارات بنجاح')
    );
});

// @desc    تغيير كلمة المرور
// @route   PUT /api/v1/auth/change-password
// @access  Private
exports.changePassword = asyncHandler(async (req, res, next) => {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
        return next(new ApiError(400, 'يرجى إدخال كلمة المرور الحالية وكلمة المرور الجديدة'));
    }

    if (newPassword.length < 6) {
        return next(new ApiError(400, 'كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف'));
    }

    const user = await User.scope('withPassword').findByPk(req.user.id);
    if (!user) {
        return next(new ApiError(404, 'المستخدم غير موجود'));
    }

    if (!(await user.comparePassword(currentPassword))) {
        return next(new ApiError(400, 'كلمة المرور الحالية غير صحيحة'));
    }

    user.password = newPassword;
    await user.save();

    // إصدار توكن جديد للجلسة الحالية
    const token = generateToken(user.id);

    // تسجيل العملية في سجلات التدقيق
    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: user.id,
        action: 'تغيير كلمة المرور',
        targetType: 'user',
        targetId: user.id,
        details: `قام المستخدم ${user.fullName} بتغيير كلمة المرور الخاصة به`,
        req
    });

    res.status(200).json(
        new ApiResponse(200, { token }, 'تم تغيير كلمة المرور بنجاح وتم إبطال الجلسات السابقة')
    );
});

// @desc    طلب استعادة كلمة المرور (آلي عبر البريد الإلكتروني أو يدوي عبر الإدارة بالهاتف)
// @route   POST /api/v1/auth/forgot-password
// @access  Public
exports.forgotPassword = asyncHandler(async (req, res, next) => {
    const { phone, email, identifier } = req.body;
    const lookup = (identifier || email || phone || '').trim();
    if (!lookup) {
        return next(new ApiError(400, 'يرجى إدخال البريد الإلكتروني أو رقم الهاتف'));
    }

    const { Op } = require('sequelize');
    const { generateOtp, normalizePhoneKey } = require('../../services/otp.service');
    const { sendEmail } = require('../../services/email.service');
    const PasswordResetRequest = require('./passwordResetRequest.model');

    let user;
    if (lookup.includes('@')) {
        user = await User.findOne({ where: { email: lookup } });
    } else {
        const localDigits = normalizePhoneKey(lookup);
        user = await User.findOne({ where: { phone: { [Op.like]: `%${localDigits}` } } });
    }

    if (!user) {
        return next(new ApiError(404, 'لا يوجد حساب مسجل بهذه البيانات'));
    }

    // 1. إذا كان للحساب بريد إلكتروني، نرسل رمز التحقق (OTP) آلياً عبر البريد
    if (user.email) {
        const code = generateOtp(user.email, 'reset_password');
        const mailResult = await sendEmail({
            to: user.email,
            subject: 'رمز استعادة كلمة المرور — Sellink',
            text: `مرحباً ${user.fullName}، رمز استعادة كلمة المرور الخاص بك هو: ${code} (صالح لمدة 10 دقائق).`,
            html: `<div dir="rtl" style="font-family:sans-serif;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">
                <h2 style="color:#059669;">استعادة كلمة المرور</h2>
                <p>مرحباً <strong>${user.fullName}</strong>،</p>
                <p>رمز التحقق الخاص بك في منصة Sellink هو:</p>
                <div style="font-size:28px;font-weight:bold;letter-spacing:4px;color:#0F172A;background:#F8FAFC;padding:12px 20px;border-radius:8px;display:inline-block;">${code}</div>
                <p style="color:#64748B;font-size:13px;">الرمز صالح لمدة 10 دقائق فقط. لا تشاركه مع أي شخص.</p>
            </div>`
        });

        return res.status(200).json(
            new ApiResponse(
                200,
                {
                    method: 'email',
                    emailSent: mailResult.sent === true,
                    maskedEmail: user.email.replace(/(.{2}).+(@.+)/, '$1***$2'),
                    otpDebug: process.env.NODE_ENV !== 'production' ? code : undefined
                },
                'تم إرسال رمز التحقق آلياً إلى بريدك الإلكتروني'
            )
        );
    }

    // 2. إذا كان مسجلاً برقم الهاتف فقط (بدون إيميل): نسجل طلباً للإدارة للتواصل اليدوي
    const existingPending = await PasswordResetRequest.findOne({
        where: { userId: user.id, status: 'pending' }
    });
    if (!existingPending) {
        await PasswordResetRequest.create({
            userId: user.id,
            phone: user.phone,
            fullName: user.fullName,
            userRole: user.role
        });
    }

    res.status(200).json(
        new ApiResponse(
            200,
            {
                method: 'admin_manual',
                supportPhone: process.env.SUPPORT_WHATSAPP_NUMBER || '777777777'
            },
            'تم إرسال طلب استعادة كلمة المرور إلى الإدارة بنجاح، يرجى التواصل مع الإدارة عبر الواتساب أو انتظار التواصل معك'
        )
    );
});

// @desc    إعادة تعيين كلمة المرور برمز التحقق (OTP)
// @route   POST /api/v1/auth/reset-password
// @access  Public
exports.resetPassword = asyncHandler(async (req, res, next) => {
    const { phone, email, identifier, otp, newPassword } = req.body;
    const lookup = (identifier || email || phone || '').trim();
    if (!lookup || !otp || !newPassword) {
        return next(new ApiError(400, 'يرجى إدخال البريد/الهاتف ورمز التحقق وكلمة المرور الجديدة'));
    }
    if (String(newPassword).length < 6) {
        return next(new ApiError(400, 'كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف'));
    }

    const { Op } = require('sequelize');
    const { verifyOtp, normalizePhoneKey } = require('../../services/otp.service');
    const { sendEmail } = require('../../services/email.service');

    let user;
    let otpKey;
    if (lookup.includes('@')) {
        user = await User.scope('withPassword').findOne({ where: { email: lookup } });
        otpKey = lookup;
    } else {
        const localDigits = normalizePhoneKey(lookup);
        user = await User.scope('withPassword').findOne({ where: { phone: { [Op.like]: `%${localDigits}` } } });
        otpKey = user?.email || lookup;
    }

    const check = verifyOtp(otpKey, otp, 'reset_password');
    if (!check.valid) {
        return next(new ApiError(400, check.message));
    }

    if (!user) {
        return next(new ApiError(404, 'الحساب غير موجود'));
    }

    user.password = newPassword;
    await user.save();

    if (user.email) {
        sendEmail({
            to: user.email,
            subject: 'تم تغيير كلمة المرور — Sellink',
            text: `مرحباً ${user.fullName}، تم إعادة تعيين كلمة المرور الخاصة بحسابك في Sellink بنجاح.`,
            html: `<p dir="rtl">مرحباً <strong>${user.fullName}</strong>، تم إعادة تعيين كلمة المرور الخاصة بحسابك في Sellink بنجاح.</p>`
        }).catch(() => {});
    }

    res.status(200).json(new ApiResponse(200, null, 'تم إعادة تعيين كلمة المرور بنجاح'));
});
