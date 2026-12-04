const PaymentMethod = require('./paymentMethod.model');
const Setting = require('../settings/setting.model');
const ApiError = require('../../utils/ApiError');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { clearCache } = require('../../middleware/cache');
const { logAction } = require('../auditLogs/auditLog.service');

// @desc    جلب طرق الدفع والمحافظ المفعّلة للعملاء والتجار
// @route   GET /api/v1/payment-methods
// @access  Public
exports.getPaymentMethods = asyncHandler(async (req, res, next) => {
    const [methods, codSetting] = await Promise.all([
        PaymentMethod.findAll({
            where: { isActive: true },
            order: [['sortOrder', 'ASC'], ['created_at', 'ASC']]
        }),
        Setting.findOne({ where: { key: 'globalCodEnabled' } })
    ]);

    const codDisabled = codSetting && codSetting.value === 'false';
    const filtered = codDisabled
        ? methods.filter((m) => m.type !== 'cash_on_delivery')
        : methods;

    res.status(200).json(new ApiResponse(200, filtered, 'تم جلب طرق الدفع والمحافظ بنجاح'));
});

// @desc    جلب جميع طرق الدفع والمحافظ لإدارة النظام
// @route   GET /api/v1/payment-methods/admin
// @access  Private (Admin)
exports.getAdminPaymentMethods = asyncHandler(async (req, res, next) => {
    const methods = await PaymentMethod.findAll({
        order: [['sortOrder', 'ASC'], ['created_at', 'ASC']]
    });

    res.status(200).json(new ApiResponse(200, methods, 'تم جلب طرق الدفع بنجاح'));
});

// @desc    إضافة محفظة أو طريقة دفع جديدة
// @route   POST /api/v1/payment-methods
// @access  Private (Admin)
exports.createPaymentMethod = asyncHandler(async (req, res, next) => {
    const {
        nameAr,
        nameEn,
        type,
        accountNumber,
        accountName,
        instructions,
        logo,
        isActive,
        sortOrder
    } = req.body;

    const cleanNameAr = nameAr ? String(nameAr).trim() : '';
    if (!cleanNameAr) {
        return next(new ApiError(400, 'يرجى إدخال اسم المحفظة أو طريقة الدفع بالعربية'));
    }

    const allowedTypes = new Set(['cash_on_delivery', 'wallet', 'bank_transfer']);
    const resolvedType = allowedTypes.has(type) ? type : 'wallet';

    const method = await PaymentMethod.create({
        nameAr: cleanNameAr,
        nameEn: nameEn && String(nameEn).trim() ? String(nameEn).trim() : null,
        type: resolvedType,
        accountNumber: accountNumber && String(accountNumber).trim() ? String(accountNumber).trim() : null,
        accountName: accountName && String(accountName).trim() ? String(accountName).trim() : null,
        instructions: instructions && String(instructions).trim() ? String(instructions).trim() : null,
        logo: logo && String(logo).trim() ? String(logo).trim() : null,
        isActive: isActive !== undefined ? Boolean(isActive) : true,
        sortOrder: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 0
    });

    await clearCache('cache:/api/v1/payment-methods*');

    await logAction({
        userId: req.user?.id || null,
        action: 'إضافة طريقة دفع',
        targetType: 'payment_method',
        targetId: method.id,
        details: `تمت إضافة طريقة الدفع / المحفظة "${method.nameAr}" (${method.type})`,
        req
    });

    res.status(201).json(new ApiResponse(201, method, 'تمت إضافة طريقة الدفع بنجاح'));
});

// @desc    تعديل محفظة أو طريقة دفع
// @route   PUT /api/v1/payment-methods/:id
// @access  Private (Admin)
exports.updatePaymentMethod = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const method = await PaymentMethod.findByPk(id);
    if (!method) {
        return next(new ApiError(404, 'طريقة الدفع غير موجودة'));
    }

    const {
        nameAr,
        nameEn,
        type,
        accountNumber,
        accountName,
        instructions,
        logo,
        isActive,
        sortOrder
    } = req.body;

    const updateData = {};
    if (nameAr !== undefined) {
        const clean = String(nameAr).trim();
        if (!clean) return next(new ApiError(400, 'اسم طريقة الدفع مطلوب'));
        updateData.nameAr = clean;
    }
    if (nameEn !== undefined) {
        updateData.nameEn = nameEn && String(nameEn).trim() ? String(nameEn).trim() : null;
    }
    if (type !== undefined && ['cash_on_delivery', 'wallet', 'bank_transfer'].includes(type)) {
        updateData.type = type;
    }
    if (accountNumber !== undefined) {
        updateData.accountNumber = accountNumber && String(accountNumber).trim() ? String(accountNumber).trim() : null;
    }
    if (accountName !== undefined) {
        updateData.accountName = accountName && String(accountName).trim() ? String(accountName).trim() : null;
    }
    if (instructions !== undefined) {
        updateData.instructions = instructions && String(instructions).trim() ? String(instructions).trim() : null;
    }
    if (logo !== undefined) {
        updateData.logo = logo && String(logo).trim() ? String(logo).trim() : null;
    }
    if (isActive !== undefined) {
        updateData.isActive = Boolean(isActive);
    }
    if (sortOrder !== undefined) {
        updateData.sortOrder = Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : method.sortOrder;
    }

    await method.update(updateData);
    await clearCache('cache:/api/v1/payment-methods*');

    await logAction({
        userId: req.user?.id || null,
        action: 'تعديل طريقة دفع',
        targetType: 'payment_method',
        targetId: method.id,
        details: `تم تعديل طريقة الدفع / المحفظة "${method.nameAr}"`,
        req
    });

    res.status(200).json(new ApiResponse(200, method, 'تم تحديث طريقة الدفع بنجاح'));
});

// @desc    حذف محفظة أو طريقة دفع
// @route   DELETE /api/v1/payment-methods/:id
// @access  Private (Admin)
exports.deletePaymentMethod = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const method = await PaymentMethod.findByPk(id);
    if (!method) {
        return next(new ApiError(404, 'طريقة الدفع غير موجودة'));
    }

    const deletedName = method.nameAr;
    await method.destroy();
    await clearCache('cache:/api/v1/payment-methods*');

    await logAction({
        userId: req.user?.id || null,
        action: 'حذف طريقة دفع',
        targetType: 'payment_method',
        targetId: id,
        details: `تم حذف طريقة الدفع / المحفظة "${deletedName}"`,
        req
    });

    res.status(200).json(new ApiResponse(200, null, 'تم حذف طريقة الدفع بنجاح'));
});
