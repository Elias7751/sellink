const { Op } = require('sequelize');
const AuditLog = require('./auditLog.model');
const BlockedIp = require('./blockedIp.model');
const User = require('../users/user.model');
const asyncHandler = require('../../utils/asyncHandler');
const ApiResponse = require('../../utils/ApiResponse');
const ApiError = require('../../utils/ApiError');
const { getPagination, getPagingData } = require('../../utils/pagination');
const { invalidateBlockedIpCache } = require('../../middleware/ipBlocker');
const { logAction } = require('./auditLog.service');

// @desc    جلب جميع السجلات مع دعم البحث والفلترة والتاريخ ومستوى الخطورة
// @route   GET /api/v1/admin/logs
// @access  Private (Admin)
exports.getAuditLogs = asyncHandler(async (req, res, next) => {
    const { page, limit, search, action, targetType, severity, startDate, endDate } = req.query;

    const whereClause = {};

    if (action && action !== 'all') {
        whereClause.action = action;
    }

    if (targetType && targetType !== 'all') {
        whereClause.targetType = targetType;
    }

    if (severity && severity !== 'all') {
        whereClause.severity = severity;
    }

    if (startDate || endDate) {
        whereClause.createdAt = {};
        if (startDate) {
            whereClause.createdAt[Op.gte] = new Date(`${startDate}T00:00:00.000Z`);
        }
        if (endDate) {
            whereClause.createdAt[Op.lte] = new Date(`${endDate}T23:59:59.999Z`);
        }
    }

    if (search && search.trim()) {
        const q = `%${search.trim()}%`;
        whereClause[Op.or] = [
            { details: { [Op.like]: q } },
            { action: { [Op.like]: q } },
            { ipAddress: { [Op.like]: q } },
            { targetId: { [Op.like]: q } },
            { '$user.full_name$': { [Op.like]: q } },
            { '$user.phone$': { [Op.like]: q } }
        ];
    }

    const queryOptions = {
        where: whereClause,
        include: [
            { model: User, as: 'user', attributes: ['id', 'fullName', 'phone', 'role'], required: false }
        ],
        order: [['createdAt', 'DESC']],
        subQuery: false
    };

    if (page || limit) {
        const { limit: qLimit, offset } = getPagination(page, limit || 25);
        const data = await AuditLog.findAndCountAll({
            ...queryOptions,
            limit: qLimit,
            offset
        });
        return res.status(200).json(new ApiResponse(200, getPagingData(data, page, qLimit), 'تم جلب السجلات بنجاح'));
    }

    const logs = await AuditLog.findAll({
        ...queryOptions,
        limit: 100
    });

    res.status(200).json(new ApiResponse(200, logs, 'تم جلب السجلات بنجاح'));
});

// @desc    تنظيف السجلات الأقدم من عدد معين من الأيام
// @route   DELETE /api/v1/admin/logs/cleanup
// @access  Private (Admin)
exports.cleanupLogs = asyncHandler(async (req, res, next) => {
    const days = parseInt(req.query.days || req.body?.days || 30, 10);
    if (isNaN(days) || days < 7) {
        return next(new ApiError(400, 'الحد الأدنى للاحتفاظ بالسجلات هو 7 أيام'));
    }

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    const deletedCount = await AuditLog.destroy({
        where: {
            createdAt: { [Op.lt]: cutoff }
        }
    });

    await logAction({
        userId: req.user.id,
        action: 'تنظيف السجلات',
        targetType: 'system',
        details: `تم حذف ${deletedCount} سجل نشاط أقدم من ${days} يوماً`,
        severity: 'critical',
        metadata: { days, deletedCount },
        req
    });

    res.status(200).json(
        new ApiResponse(200, { deletedCount, days }, `تم تنظيف ${deletedCount} سجل أقدم من ${days} يوماً`)
    );
});

// @desc    جلب قائمة عناوين IP المحظورة
// @route   GET /api/v1/admin/security/blocked-ips
// @access  Private (Admin)
exports.getBlockedIps = asyncHandler(async (req, res, next) => {
    const blocked = await BlockedIp.findAll({
        order: [['createdAt', 'DESC']]
    });
    res.status(200).json(new ApiResponse(200, blocked, 'تم جلب قائمة العناوين المحظورة'));
});

// @desc    حظر عنوان IP
// @route   POST /api/v1/admin/security/block-ip
// @access  Private (Admin)
exports.blockIp = asyncHandler(async (req, res, next) => {
    const { ipAddress, reason } = req.body;
    if (!ipAddress || !ipAddress.trim()) {
        return next(new ApiError(400, 'يرجى تحديد عنوان IP'));
    }

    const cleanIp = ipAddress.trim();
    if (cleanIp === '127.0.0.1' || cleanIp === '::1' || cleanIp === '::ffff:127.0.0.1') {
        return next(new ApiError(400, 'لا يمكن حظر عنوان الخادم المحلي (localhost)'));
    }

    const [entry, created] = await BlockedIp.findOrCreate({
        where: { ipAddress: cleanIp },
        defaults: {
            reason: reason || 'نشاط مشبوه تم رصده في السجلات',
            blockedBy: req.user.id
        }
    });

    if (!created) {
        return next(new ApiError(400, 'عنوان الـ IP هذا محظور بالفعل'));
    }

    invalidateBlockedIpCache();

    await logAction({
        userId: req.user.id,
        action: 'حظر IP',
        targetType: 'system',
        targetId: cleanIp,
        details: `تم حظر عنوان الشبكة ${cleanIp} (السبب: ${entry.reason})`,
        severity: 'critical',
        metadata: { ipAddress: cleanIp, reason: entry.reason },
        req
    });

    res.status(201).json(new ApiResponse(201, entry, `تم حظر العنوان ${cleanIp} بنجاح`));
});

// @desc    فك حظر عنوان IP
// @route   DELETE /api/v1/admin/security/unblock-ip/:id
// @access  Private (Admin)
exports.unblockIp = asyncHandler(async (req, res, next) => {
    const entry = await BlockedIp.findByPk(req.params.id);
    if (!entry) {
        return next(new ApiError(404, 'السجل غير موجود'));
    }

    const ip = entry.ipAddress;
    await entry.destroy();
    invalidateBlockedIpCache();

    await logAction({
        userId: req.user.id,
        action: 'فك حظر IP',
        targetType: 'system',
        targetId: ip,
        details: `تم فك الحظر عن عنوان الشبكة ${ip}`,
        severity: 'warning',
        req
    });

    res.status(200).json(new ApiResponse(200, null, `تم فك الحظر عن ${ip} بنجاح`));
});
