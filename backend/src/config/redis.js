const redis = require('redis');

// Create Redis Client with limited retry strategy to avoid CPU/log spikes when Redis is not running
const redisClient = redis.createClient({
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    socket: {
        reconnectStrategy: (retries) => {
            if (retries > 3) {
                // Stop retrying after 3 attempts
                return false;
            }
            return Math.min(retries * 500, 2000);
        }
    }
});

let warnedOffline = false;
redisClient.on('error', (err) => {
    if (!warnedOffline) {
        console.warn('ℹ️ Redis غير متصل (يعمل النظام في الوضع المباشر بدون كاش مؤقت):', err.message);
        warnedOffline = true;
    }
});

redisClient.on('connect', () => {
    console.log('✅ Connected to Redis successfully!');
});

// Connect to Redis
(async () => {
    try {
        await redisClient.connect();
    } catch (error) {
        if (!warnedOffline) {
            console.warn('ℹ️ تعذر الاتصال بـ Redis، استمرار العمل بدون كاش مؤقت.');
            warnedOffline = true;
        }
    }
})();

module.exports = redisClient;
