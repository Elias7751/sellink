const Setting = require('./setting.model');
const ApiError = require('../../utils/ApiError');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');

// @desc    جلب جميع الإعدادات
// @route   GET /api/v1/settings
// @access  Public
exports.getSettings = asyncHandler(async (req, res, next) => {
    const settings = await Setting.findAll();

    // تحويل المصفوفة إلى كائن (Object) لسهولة الاستخدام في الواجهة الأمامية
    const settingsObject = {};
    settings.forEach(setting => {
        let value = setting.value;
        if (setting.type === 'number') value = Number(value);
        if (setting.type === 'boolean') value = value === 'true';
        if (setting.type === 'json') value = JSON.parse(value);

        settingsObject[setting.key] = value;
    });

    res.status(200).json(new ApiResponse(200, settingsObject, 'تم جلب الإعدادات بنجاح'));
});

// @desc    تحديث الإعدادات مع تسجيل التغييرات قبل وبعد
// @route   PUT /api/v1/settings
// @access  Private (Admin)
exports.updateSettings = asyncHandler(async (req, res, next) => {
    const settingsData = req.body; // يتوقع أن يكون كائن { key: value, ... }

    // إذا لم يكن المشرف يملك settings.manage (أو *), نسمح له فقط بتعديل مفاتيح الصفحات القانونية
    const userPerms = req.user?.permissions;
    const isSuperOrSettingsManager = !userPerms ||
        (Array.isArray(userPerms) && (userPerms.includes('*') || userPerms.includes('settings.manage')));
    if (!isSuperOrSettingsManager) {
        const legalKeys = new Set([
            'privacy_policy',
            'terms_conditions',
            'customer_guide',
            'merchant_guide',
            'privacyPolicy',
            'termsAndConditions'
        ]);
        const unauthorizedKeys = Object.keys(settingsData || {}).filter((k) => !legalKeys.has(k));
        if (unauthorizedKeys.length > 0) {
            return next(new ApiError(403, 'صلاحيتك تقتصر على تعديل الصفحات القانونية فقط'));
        }
    }

    const existingRows = await Setting.findAll();
    const existingMap = {};
    existingRows.forEach((r) => {
        existingMap[r.key] = r.value;
    });

    const changes = [];

    for (const [key, value] of Object.entries(settingsData)) {
        let stringValue = value;
        if (typeof value === 'object') stringValue = JSON.stringify(value);
        else stringValue = String(value);

        const oldVal = existingMap[key] !== undefined ? existingMap[key] : null;
        if (oldVal !== stringValue) {
            changes.push({ field: key, oldValue: oldVal, newValue: stringValue });
        }

        await Setting.upsert({
            key,
            value: stringValue,
            type: typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : typeof value === 'object' ? 'json' : 'string'
        });
    }

    if (changes.length > 0 && req.user) {
        const { logAction } = require('../auditLogs/auditLog.service');
        await logAction({
            userId: req.user.id,
            action: 'تحديث الإعدادات',
            targetType: 'system',
            details: `تم تعديل ${changes.length} إعداد من إعدادات النظام (${changes.map((c) => c.field).join(', ')})`,
            severity: 'critical',
            metadata: { changes },
            req
        });
    }

    res.status(200).json(new ApiResponse(200, null, 'تم تحديث الإعدادات بنجاح'));
});
