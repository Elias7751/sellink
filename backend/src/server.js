const http = require('http');
const app = require('./app');
const sequelize = require('./config/database');
const { DataTypes } = require('sequelize');
const mysql = require('mysql2/promise');
const { initRealtime } = require('./services/realtime.service');

// إضافة أعمدة إيصالات الدفع لجدول الطلبات بأمان في حال غيابها دون المساس بالبيانات
async function ensureOrderPaymentColumns() {
    try {
        const qi = sequelize.getQueryInterface();
        const table = await qi.describeTable('orders');
        const isPg = sequelize.getDialect() === 'postgres';
        const specs = [
            ['payment_method_id', { type: DataTypes.UUID, allowNull: true }],
            ['payment_method_name', { type: DataTypes.STRING, allowNull: true }],
            [
                'payment_status',
                {
                    type: isPg
                        ? DataTypes.STRING(32)
                        : DataTypes.ENUM('unpaid', 'pending_verification', 'verified', 'rejected'),
                    allowNull: false,
                    defaultValue: 'unpaid'
                }
            ],
            [
                'payment_receipt_url',
                { type: isPg ? DataTypes.TEXT : DataTypes.TEXT('long'), allowNull: true }
            ],
            ['payment_reference', { type: DataTypes.STRING, allowNull: true }],
            ['payment_note', { type: DataTypes.TEXT, allowNull: true }]
        ];
        for (const [col, def] of specs) {
            if (!table[col]) {
                await qi.addColumn('orders', col, def);
                console.log(`✅ تمت إضافة عمود ${col} إلى جدول orders`);
            }
        }
    } catch (err) {
        console.warn('ℹ️ تخطي فحص أعمدة الدفع في جدول orders:', err.message);
    }
}

// التحقق من المتغيرات البيئية الإلزامية
if (!process.env.JWT_SECRET) {
    console.error('❌ خطأ فادح: لم يتم تعيين متغير البيئة JWT_SECRET');
    process.exit(1);
}

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';

// دالة لإنشاء قاعدة البيانات تلقائياً إذا لم تكن موجودة (MySQL فقط)
async function ensureDatabaseExists() {
    if (process.env.DATABASE_URL || !process.env.DB_HOST) return;
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            port: process.env.DB_PORT || 3306,
            user: process.env.DB_USER,
            password: process.env.DB_PASS,
        });
        await connection.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
        await connection.end();
        console.log(`✅ تم التأكد من وجود قاعدة البيانات: ${process.env.DB_NAME}`);
    } catch (err) {
        console.error('❌ خطأ أثناء محاولة إنشاء قاعدة البيانات:', err.message);
    }
}

let server;

async function startServer() {
    await ensureDatabaseExists();

    try {
        await sequelize.authenticate();
        console.log('✅ متصل بقاعدة البيانات بنجاح عبر Sequelize');

        if (process.env.NODE_ENV !== 'production') {
            await sequelize.sync();
            console.log('✅ تم مزامنة جداول قاعدة البيانات بنجاح');
        } else {
            console.log('ℹ️ تم تخطي مزامنة جداول قاعدة البيانات التلقائية في وضع الإنتاج');
        }

        await ensureOrderPaymentColumns();

        server = http.createServer(app);
        initRealtime(server);
        server.listen(PORT, HOST, () => {
            console.log(`🚀 الخادم يعمل على ${HOST}:${PORT} في وضع ${process.env.NODE_ENV || 'development'}`);
        });
    } catch (err) {
        console.error('❌ خطأ في الاتصال بقاعدة البيانات أو تشغيل الخادم:', err.message);
        process.exit(1);
    }
}

function gracefulShutdown(signal) {
    console.log(`ℹ️ تم استلام إشارة ${signal}، جاري إغلاق الخادم بأمان...`);
    if (server) {
        server.close(async () => {
            try {
                await sequelize.close();
            } catch (_) {}
            process.exit(0);
        });
        setTimeout(() => process.exit(1), 10000).unref();
    } else {
        process.exit(0);
    }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (err) => {
    console.error(`Unhandled Rejection: ${err.message}`);
    process.exit(1);
});

startServer();
