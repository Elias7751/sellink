const jwt = require('jsonwebtoken');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const User = require('../modules/users/user.model');

// حماية الـ Routes والتحقق من تسجيل الدخول
exports.protect = asyncHandler(async (req, res, next) => {
    let token;

    // التحقق من وجود التوكن في الـ Headers
    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer')
    ) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
        return next(new ApiError(401, 'غير مصرح لك بالوصول، يرجى تسجيل الدخول أولاً'));
    }

    try {
        // التحقق من صحة التوكن
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // البحث عن المستخدم المرتبط بالتوكن
        const user = await User.findByPk(decoded.id);

        if (!user) {
            return next(new ApiError(401, 'المستخدم المرتبط بهذا التوكن لم يعد موجوداً'));
        }

        if (user.status === 'blocked') {
            return next(new ApiError(403, 'هذا الحساب محظور حالياً'));
        }

        if (typeof user.changedPasswordAfter === 'function' && user.changedPasswordAfter(decoded.iat)) {
            return next(new ApiError(401, 'تم تغيير كلمة المرور مؤخراً، يرجى تسجيل الدخول مرة أخرى'));
        }

        // التحقق مما إذا تم تغيير كلمة المرور بعد إصدار التوكن
        if (user.changedPasswordAfter && user.changedPasswordAfter(decoded.iat)) {
            return next(new ApiError(401, 'تم تغيير كلمة المرور مؤخراً، يرجى تسجيل الدخول مجدداً'));
        }

        // تعيين المستخدم في الطلب
        req.user = user;
        next();
    } catch (err) {
        return next(new ApiError(401, 'توكن غير صالح أو منتهي الصلاحية'));
    }
});

// التحقق من صلاحيات الأدوار (Roles)
exports.authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return next(
                new ApiError(
                    403,
                    `الدور (${req.user.role}) غير مصرح له بالوصول إلى هذا الإجراء`
                )
            );
        }
        next();
    };
};

// دالة مساعدة لتوسيع صلاحيات المشرف عبر الأسماء المستعارة
function getExpandedUserPermissions(user) {
    const { PERMISSION_ALIASES } = require('../config/permissions');
    let userPerms = user.permissions;
    if (typeof userPerms === 'string') {
        try {
            userPerms = JSON.parse(userPerms);
        } catch (_) {
            userPerms = null;
        }
    }
    if (!userPerms || (Array.isArray(userPerms) && userPerms.includes('*'))) {
        return null; // Super Admin
    }
    const expandedPerms = new Set(Array.isArray(userPerms) ? userPerms : []);
    for (const p of Array.from(expandedPerms)) {
        if (PERMISSION_ALIASES[p]) {
            for (const aliasTarget of PERMISSION_ALIASES[p]) {
                expandedPerms.add(aliasTarget);
            }
        }
    }
    return expandedPerms;
}

// التحقق من الصلاحيات الدقيقة للمشرفين (تتطلب تحقق جميع الصلاحيات المذكورة)
exports.requirePermission = (...requiredPermissions) => {
    return (req, res, next) => {
        if (!req.user || req.user.role !== 'admin') {
            return next(new ApiError(403, 'غير مصرح لك بالوصول إلى هذا الإجراء'));
        }

        const expandedPerms = getExpandedUserPermissions(req.user);
        if (expandedPerms === null) {
            return next();
        }

        // التحقق من انتهاء الصلاحية المؤقتة للمشرف
        if (req.user.permissionsExpiresAt && new Date() > new Date(req.user.permissionsExpiresAt)) {
            return next(new ApiError(403, 'انتهت مدة الصلاحية المؤقتة لهذا الحساب، يرجى مراجعة المدير العام'));
        }

        const hasAll = requiredPermissions.every((perm) => expandedPerms.has(perm));
        if (!hasAll) {
            return next(new ApiError(403, 'ليس لديك الصلاحية الكافية لتنفيذ هذا الإجراء'));
        }

        next();
    };
};

// التحقق من امتلاك أي صلاحية واحدة على الأقل من القائمة
exports.requireAnyPermission = (...allowedPermissions) => {
    return (req, res, next) => {
        if (!req.user || req.user.role !== 'admin') {
            return next(new ApiError(403, 'غير مصرح لك بالوصول إلى هذا الإجراء'));
        }

        const expandedPerms = getExpandedUserPermissions(req.user);
        if (expandedPerms === null) {
            return next();
        }

        if (req.user.permissionsExpiresAt && new Date() > new Date(req.user.permissionsExpiresAt)) {
            return next(new ApiError(403, 'انتهت مدة الصلاحية المؤقتة لهذا الحساب، يرجى مراجعة المدير العام'));
        }

        const hasAny = allowedPermissions.some((perm) => expandedPerms.has(perm));
        if (!hasAny) {
            return next(new ApiError(403, 'ليس لديك الصلاحية الكافية لتنفيذ هذا الإجراء'));
        }

        next();
    };
};
