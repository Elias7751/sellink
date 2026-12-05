const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const { sendFcmToUser } = require('./fcm.service');

let ioInstance = null;

function initRealtime(httpServer) {
    if (ioInstance) return ioInstance;

    const io = new Server(httpServer, {
        cors: {
            origin: true,
            credentials: true,
            methods: ['GET', 'POST']
        },
        transports: ['websocket', 'polling']
    });

    io.use(async (socket, next) => {
        try {
            const rawToken =
                socket.handshake.auth?.token ||
                socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '') ||
                socket.handshake.query?.token;

            if (!rawToken) {
                return next(new Error('Unauthorized'));
            }

            const decoded = jwt.verify(String(rawToken), process.env.JWT_SECRET);
            const User = require('../modules/users/user.model');
            const user = await User.findByPk(decoded.id, {
                attributes: ['id', 'role', 'status', 'parentStoreId']
            });

            if (!user || user.status === 'blocked') {
                return next(new Error('Unauthorized'));
            }

            socket.user = user;
            return next();
        } catch (err) {
            return next(new Error('Unauthorized'));
        }
    });

    io.on('connection', async (socket) => {
        const user = socket.user;
        if (!user) return;

        socket.join(`user:${user.id}`);

        if (user.role === 'admin') {
            socket.join('admins');
        } else if (user.role === 'store_driver' && user.parentStoreId) {
            socket.join(`store:${user.parentStoreId}`);
        } else if (user.role === 'store_owner') {
            try {
                const Store = require('../modules/stores/store.model');
                const store = await Store.findOne({
                    where: { ownerId: user.id },
                    attributes: ['id']
                });
                if (store) {
                    socket.join(`store:${store.id}`);
                }
            } catch (_) {}
        }

        socket.emit('realtime:ready', {
            userId: user.id,
            role: user.role,
            connectedAt: new Date().toISOString()
        });
    });

    ioInstance = io;
    console.log('✅ تم تفعيل البث الحي Socket.IO بنجاح');
    return ioInstance;
}

function getIo() {
    return ioInstance;
}

function getConnectedCount() {
    if (!ioInstance) return 0;
    return ioInstance.engine?.clientsCount || 0;
}

function emitToUser(userId, event, payload) {
    if (!ioInstance || !userId) return;
    ioInstance.to(`user:${userId}`).emit(event, payload);
}

function emitToStore(storeId, event, payload) {
    if (!ioInstance || !storeId) return;
    ioInstance.to(`store:${storeId}`).emit(event, payload);
}

function emitToAdmins(event, payload) {
    if (!ioInstance) return;
    ioInstance.to('admins').emit(event, payload);
}

/**
 * ينشئ إشعار قاعدة البيانات ويبثّه لحظياً عبر Socket.IO وFCM Push دون تعطيل مسار الطلب
 */
async function dispatchOrderRealtime({
    recipientUserId,
    storeId,
    notifyAdmins = false,
    event,
    eventPayload = {},
    title,
    message,
    type = 'order',
    link = null,
    pushData = {}
}) {
    if (recipientUserId && title && message) {
        try {
            const Notification = require('../modules/notifications/notification.model');
            const created = await Notification.create({
                userId: recipientUserId,
                title,
                message,
                type,
                link
            });
            emitToUser(recipientUserId, 'notification:new', created.toJSON ? created.toJSON() : created);
        } catch (_) {}

        sendFcmToUser(recipientUserId, {
            title,
            body: message,
            data: { type, link: link || '', ...pushData }
        }).catch(() => {});
    }

    if (event) {
        if (recipientUserId) emitToUser(recipientUserId, event, eventPayload);
        if (storeId) emitToStore(storeId, event, eventPayload);
        if (notifyAdmins) emitToAdmins(event, eventPayload);
    }
}

module.exports = {
    initRealtime,
    getIo,
    getConnectedCount,
    emitToUser,
    emitToStore,
    emitToAdmins,
    dispatchOrderRealtime
};
