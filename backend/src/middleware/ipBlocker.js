const BlockedIp = require('../modules/auditLogs/blockedIp.model');

let cachedIps = new Set();
let lastFetchTime = 0;
const CACHE_TTL_MS = 30000; // 30 seconds

const refreshCacheIfNeeded = async () => {
    const now = Date.now();
    if (now - lastFetchTime < CACHE_TTL_MS) return;
    try {
        const rows = await BlockedIp.findAll({ attributes: ['ipAddress'] });
        cachedIps = new Set(rows.map((r) => r.ipAddress));
        lastFetchTime = now;
    } catch {
        // Fail open if table is not yet synced during initial boot
    }
};

exports.invalidateBlockedIpCache = () => {
    lastFetchTime = 0;
};

exports.ipBlocker = async (req, res, next) => {
    await refreshCacheIfNeeded();

    const clientIp = (req.ip || req.socket?.remoteAddress || '').replace(/^::ffff:/, '');

    if (clientIp && cachedIps.has(clientIp)) {
        return res.status(403).json({
            success: false,
            message: 'تم حظر وصول عنوان الشبكة (IP) الخاص بك من قبل إدارة النظام.'
        });
    }

    next();
};
