const Notification = require('./notification.model');
const ApiError = require('../../utils/ApiError');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { getPagination, getPagingData } = require('../../utils/pagination');
const { emitToUser } = require('../../services/realtime.service');
const { sendFcmToUser, sendFcmToUsers } = require('../../services/fcm.service');

// @desc    جلب إشعارات المستخدم
// @route   GET /api/v1/notifications
// @access  Private
exports.getNotifications = asyncHandler(async (req, res, next) => {
    const { page, limit } = req.query;
    if (page || limit) {
        const { limit: qLimit, offset } = getPagination(page, limit || 20);
        const data = await Notification.findAndCountAll({
            where: { userId: req.user.id },
            order: [['created_at', 'DESC']],
            limit: qLimit,
            offset
        });
        return res.status(200).json(new ApiResponse(200, getPagingData(data, page, qLimit), 'تم جلب الإشعارات بنجاح'));
    }

    const notifications = await Notification.findAll({
        where: { userId: req.user.id },
        order: [['created_at', 'DESC']],
        limit: 50
    });

    res.status(200).json(new ApiResponse(200, notifications, 'تم جلب الإشعارات بنجاح'));
});

// @desc    جلب عدد الإشعارات غير المقروءة
// @route   GET /api/v1/notifications/unread-count
// @access  Private
exports.getUnreadCount = asyncHandler(async (req, res, next) => {
    const count = await Notification.count({
        where: { userId: req.user.id, isRead: false }
    });

    res.status(200).json(new ApiResponse(200, { unreadCount: count }, 'تم جلب العدد بنجاح'));
});

// @desc    تحديد إشعار كمقروء
// @route   PUT /api/v1/notifications/:id/read
// @access  Private
exports.markAsRead = asyncHandler(async (req, res, next) => {
    const { id } = req.params;

    const notification = await Notification.findOne({
        where: { id, userId: req.user.id }
    });

    if (!notification) {
        return next(new ApiError(404, 'الإشعار غير موجود'));
    }

    await notification.update({ isRead: true });

    res.status(200).json(new ApiResponse(200, notification, 'تم تحديد الإشعار كمقروء'));
});

// @desc    تحديد كل الإشعارات كمقروءة
// @route   PUT /api/v1/notifications/read-all
// @access  Private
exports.markAllAsRead = asyncHandler(async (req, res, next) => {
    await Notification.update(
        { isRead: true },
        { where: { userId: req.user.id, isRead: false } }
    );

    res.status(200).json(new ApiResponse(200, null, 'تم تحديد جميع الإشعارات كمقروءة'));
});

// @desc    حذف إشعار
// @route   DELETE /api/v1/notifications/:id
// @access  Private
exports.deleteNotification = asyncHandler(async (req, res, next) => {
    const { id } = req.params;

    const notification = await Notification.findOne({
        where: { id, userId: req.user.id }
    });

    if (!notification) {
        return next(new ApiError(404, 'الإشعار غير موجود'));
    }

    await notification.destroy();

    res.status(200).json(new ApiResponse(200, null, 'تم حذف الإشعار بنجاح'));
});

// @desc    إرسال إشعار (Admin - فردي أو جماعي حسب الفئة)
// @route   POST /api/v1/notifications/send
// @access  Private (Admin)
exports.sendNotification = asyncHandler(async (req, res, next) => {
    const { userId, target, title, message, type, link } = req.body;

    if (!title || !message) {
        return next(new ApiError(400, 'يرجى إدخال عنوان ونص الإشعار'));
    }

    if (userId) {
        const notification = await Notification.create({
            userId,
            title,
            message,
            type: type || 'system',
            link: link || null
        });
        emitToUser(userId, 'notification:new', notification.toJSON ? notification.toJSON() : notification);
        sendFcmToUser(userId, {
            title,
            body: message,
            data: { type: type || 'system', link: link || '' }
        }).catch(() => {});
        return res.status(201).json(new ApiResponse(201, notification, 'تم إرسال الإشعار بنجاح'));
    }

    // إرسال جماعي حسب الفئة المستهدفة
    const User = require('../users/user.model');
    const { Op } = require('sequelize');
    const whereClause = { status: 'active' };

    if (target === 'customers') {
        whereClause.role = 'customer';
    } else if (target === 'merchants') {
        whereClause.role = 'store_owner';
    } else {
        whereClause.role = { [Op.ne]: 'admin' };
    }

    const recipients = await User.findAll({
        where: whereClause,
        attributes: ['id']
    });

    if (recipients.length === 0) {
        return next(new ApiError(404, 'لا يوجد مستخدمون نشطون في الفئة المستهدفة'));
    }

    const payloads = recipients.map((u) => ({
        userId: u.id,
        title,
        message,
        type: type || 'system',
        link: link || null
    }));

    await Notification.bulkCreate(payloads);

    const recipientIds = recipients.map((u) => u.id);
    for (const uid of recipientIds) {
        emitToUser(uid, 'notification:new', { title, message, type: type || 'system', link: link || null });
    }
    sendFcmToUsers(recipientIds, {
        title,
        body: message,
        data: { type: type || 'system', link: link || '' }
    }).catch(() => {});

    res.status(201).json(
        new ApiResponse(201, { sentCount: payloads.length }, `تم إرسال الإشعار إلى ${payloads.length} مستخدم بنجاح`)
    );
});
