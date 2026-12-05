const fs = require('fs');
const path = require('path');

let adminSdk = null;
let fcmInitialized = false;
let fcmWarningLogged = false;

function resolveCredentialConfig() {
    const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (rawJson && rawJson.trim()) {
        try {
            const text = rawJson.trim().startsWith('{')
                ? rawJson.trim()
                : Buffer.from(rawJson.trim(), 'base64').toString('utf8');
            return JSON.parse(text);
        } catch (err) {
            console.warn('⚠️ تعذر قراءة FIREBASE_SERVICE_ACCOUNT_JSON:', err.message);
        }
    }

    const jsonPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
    if (jsonPath && fs.existsSync(path.resolve(jsonPath))) {
        try {
            return JSON.parse(fs.readFileSync(path.resolve(jsonPath), 'utf8'));
        } catch (err) {
            console.warn('⚠️ تعذر قراءة ملف Firebase Service Account:', err.message);
        }
    }

    if (
        process.env.FIREBASE_PROJECT_ID &&
        process.env.FIREBASE_CLIENT_EMAIL &&
        process.env.FIREBASE_PRIVATE_KEY
    ) {
        return {
            project_id: process.env.FIREBASE_PROJECT_ID,
            client_email: process.env.FIREBASE_CLIENT_EMAIL,
            private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
        };
    }

    return null;
}

function getFirebaseAdmin() {
    if (fcmInitialized) return adminSdk;
    fcmInitialized = true;

    try {
        const admin = require('firebase-admin');
        if (admin.apps && admin.apps.length > 0) {
            adminSdk = admin;
            return adminSdk;
        }

        const serviceAccount = resolveCredentialConfig();
        if (serviceAccount) {
            admin.initializeApp({
                credential: admin.credential.cert(serviceAccount)
            });
            adminSdk = admin;
            console.log('✅ تم تفعيل Firebase Admin (FCM Push) بنجاح');
            return adminSdk;
        }

        if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
            admin.initializeApp();
            adminSdk = admin;
            console.log('✅ تم تفعيل Firebase Admin عبر GOOGLE_APPLICATION_CREDENTIALS');
            return adminSdk;
        }

        if (!fcmWarningLogged) {
            fcmWarningLogged = true;
            console.info('ℹ️ إشعارات الخلفية FCM غير مهيأة بعد (يحتاج FIREBASE_SERVICE_ACCOUNT_JSON). البث الحي Socket.IO يعمل.');
        }
    } catch (err) {
        if (!fcmWarningLogged) {
            fcmWarningLogged = true;
            console.warn('ℹ️ تعذر تهيئة Firebase Admin:', err.message);
        }
    }
    return null;
}

function isFcmEnabled() {
    return Boolean(getFirebaseAdmin());
}

function stringifyDataMap(data = {}) {
    const out = {};
    for (const [k, v] of Object.entries(data || {})) {
        if (v !== undefined && v !== null) {
            out[String(k)] = String(v);
        }
    }
    return out;
}

async function sendFcmToUser(userId, { title, body, data = {} }) {
    const admin = getFirebaseAdmin();
    if (!admin || !userId) return { sent: false };

    try {
        const User = require('../modules/users/user.model');
        const user = await User.findByPk(userId, { attributes: ['id', 'fcmToken'] });
        if (!user || !user.fcmToken) return { sent: false };

        await admin.messaging().send({
            token: user.fcmToken,
            notification: {
                title: String(title || 'إشعار جديد'),
                body: String(body || '')
            },
            data: stringifyDataMap(data),
            android: {
                priority: 'high',
                notification: {
                    sound: 'default',
                    channelId: 'sellink_high_importance'
                }
            },
            apns: {
                payload: {
                    aps: { sound: 'default' }
                }
            }
        });
        return { sent: true };
    } catch (err) {
        const code = err?.code || '';
        if (
            code === 'messaging/registration-token-not-registered' ||
            code === 'messaging/invalid-registration-token'
        ) {
            try {
                const User = require('../modules/users/user.model');
                await User.update({ fcmToken: null }, { where: { id: userId } });
            } catch (_) {}
        }
        return { sent: false, error: err.message };
    }
}

async function sendFcmToUsers(userIds = [], { title, body, data = {} }) {
    const admin = getFirebaseAdmin();
    if (!admin || !Array.isArray(userIds) || userIds.length === 0) return { sentCount: 0 };

    try {
        const { Op } = require('sequelize');
        const User = require('../modules/users/user.model');
        const users = await User.findAll({
            where: {
                id: { [Op.in]: userIds },
                fcmToken: { [Op.ne]: null }
            },
            attributes: ['id', 'fcmToken']
        });

        const validUsers = users.filter((u) => u.fcmToken && String(u.fcmToken).trim().length > 10);
        if (validUsers.length === 0) return { sentCount: 0 };

        let sentCount = 0;
        const payloadData = stringifyDataMap(data);

        for (let i = 0; i < validUsers.length; i += 500) {
            const batch = validUsers.slice(i, i + 500);
            const res = await admin.messaging().sendEachForMulticast({
                tokens: batch.map((u) => u.fcmToken),
                notification: {
                    title: String(title || 'إشعار جديد'),
                    body: String(body || '')
                },
                data: payloadData,
                android: {
                    priority: 'high',
                    notification: { sound: 'default' }
                }
            });
            sentCount += res.successCount || 0;
        }
        return { sentCount };
    } catch (err) {
        return { sentCount: 0, error: err.message };
    }
}

module.exports = {
    isFcmEnabled,
    sendFcmToUser,
    sendFcmToUsers
};
