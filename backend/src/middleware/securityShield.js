const { logAction } = require('../modules/auditLogs/auditLog.service');

const MAX_URL_LENGTH = 2048;

// مفاتيح ممنوعة لمنع هجمات تلوث النموذج الأولي (Prototype Pollution)
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// معاملات استعلام حساسة لا يُسمح بتكرارها كمصفوفة (HTTP Parameter Pollution)
const SCALAR_QUERY_KEYS = new Set([
    'id', 'userId', 'storeId', 'productId', 'orderId', 'categoryId', 'cityId', 'areaId',
    'slug', 'phone', 'email', 'role', 'status', 'sort', 'search', 'token', 'code',
    'page', 'limit', 'redirect', 'redirectUrl', 'returnUrl', 'next', 'callback', 'url', 'link'
]);

const REDIRECT_PARAM_KEYS = new Set([
    'redirect', 'redirectUrl', 'redirect_url', 'returnUrl', 'return_url', 'next', 'callback', 'callbackUrl'
]);

const LINK_FIELD_KEYS = new Set([
    'url', 'link', 'website', 'facebook', 'instagram', 'tiktok', 'googleMapsLink', 'redirect', 'returnUrl'
]);

// أنماط التلاعب بالمسارات والروابط
const PATH_TAMPER_PATTERNS = [
    /\0|%00/i,
    /\.\.(?:[\\/]|%2f|%5c|$)|%2e%2e|%252e/i,
    /\\|%5c/i
];

// أنماط حقن الأكواد (XSS)
const XSS_PATTERNS = [
    /<\s*script\b/i,
    /<\/\s*script\s*>/i,
    /\bjavascript\s*:/i,
    /\bvbscript\s*:/i,
    /\bdata\s*:\s*text\/html/i,
    /\bon(?:error|load|click|mouseover|mouseout|focus|blur|submit|change|input)\s*=/i,
    /<\s*(?:iframe|object|embed|applet|meta)\b/i
];

// أنماط حقن قواعد البيانات (SQL Injection) دون التأثير على النصوص العربية الطبيعية
const SQLI_PATTERNS = [
    /\bunion\b\s+(?:all\s+)?\bselect\b/i,
    /\bselect\b[\s\S]+\bfrom\b\s+\b(?:information_schema|mysql|pg_catalog|users|stores|orders|products)\b/i,
    /\b(?:sleep|benchmark|pg_sleep)\s*\(\s*\d+/i,
    /\bwaitfor\s+delay\b/i,
    /;\s*(?:drop|truncate|alter|delete)\s+(?:table|database|from)\b/i,
    /['"]\s*(?:or|and)\s+['"]?\d+['"]?\s*=\s*['"]?\d+['"]?/i,
    /\/\*![0-9]*|\bxp_cmdshell\b|\bload_file\s*\(|\binto\s+outfile\b/i
];

function isSafeImageDataUri(value) {
    return /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(value);
}

function getAllowedRedirectHosts() {
    const raw = process.env.ALLOWED_REDIRECT_HOSTS || process.env.CORS_ORIGINS || '';
    return new Set(
        raw
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
            .map((entry) => {
                try {
                    return entry.startsWith('http') ? new URL(entry).hostname.toLowerCase() : entry;
                } catch {
                    return entry;
                }
            })
    );
}

function isValidRedirectTarget(val) {
    const str = String(val || '').trim();
    if (!str) return true;

    // السماح بالمسارات النسبية الآمنة داخل التطبيق فقط (بدون // لتجنب protocol-relative redirect)
    if (str.startsWith('/') && !str.startsWith('//')) {
        return !XSS_PATTERNS.some((p) => p.test(str));
    }

    try {
        const parsed = new URL(str);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return false;
        }
        const allowedHosts = getAllowedRedirectHosts();
        if (allowedHosts.size === 0) {
            return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
        }
        return allowedHosts.has(parsed.hostname.toLowerCase());
    } catch {
        return false;
    }
}

function inspectValue(value, keyPath = '', depth = 0) {
    if (depth > 15) {
        return { safe: false, reason: 'بنية البيانات متداخلة أكثر من الحد المسموح (Depth Limit)' };
    }

    if (value === null || value === undefined) {
        return { safe: true };
    }

    if (typeof value === 'string') {
        if (/\0/.test(value)) {
            return { safe: false, reason: 'Null-byte injection detected', category: 'URL/Input Tampering' };
        }

        // الصور المشفرة بصيغة Base64 مسموحة إذا كانت لنوع صورة آمن فقط
        if (isSafeImageDataUri(value)) {
            return { safe: true };
        }

        const fieldName = keyPath.split('.').pop() || '';
        if (REDIRECT_PARAM_KEYS.has(fieldName) && !isValidRedirectTarget(value)) {
            return { safe: false, reason: `محاولة توجيه خارجي أو رابط مشبوه في ${keyPath}`, category: 'Open Redirect' };
        }

        if (LINK_FIELD_KEYS.has(fieldName) && value.trim()) {
            const lower = value.trim().toLowerCase();
            if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:') || lower.startsWith('file:')) {
                return { safe: false, reason: `بروتوكول رابط خطير في ${keyPath}`, category: 'XSS / Dangerous URI' };
            }
        }

        for (const pattern of XSS_PATTERNS) {
            if (pattern.test(value)) {
                return { safe: false, reason: `تم رصد محاولة حقن أكواد (XSS) في ${keyPath || 'المدخلات'}`, category: 'XSS' };
            }
        }

        for (const pattern of SQLI_PATTERNS) {
            if (pattern.test(value)) {
                return { safe: false, reason: `تم رصد محاولة حقن أوامر SQL في ${keyPath || 'المدخلات'}`, category: 'SQL Injection' };
            }
        }

        return { safe: true };
    }

    if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
            const res = inspectValue(value[i], `${keyPath}[${i}]`, depth + 1);
            if (!res.safe) return res;
        }
        return { safe: true };
    }

    if (typeof value === 'object') {
        const keys = Object.getOwnPropertyNames(value);
        for (const k of keys) {
            if (FORBIDDEN_KEYS.has(k)) {
                return { safe: false, reason: `تم رصد مفتاح خطير (${k})`, category: 'Prototype Pollution' };
            }
            const res = inspectValue(value[k], keyPath ? `${keyPath}.${k}` : k, depth + 1);
            if (!res.safe) return res;
        }
    }

    return { safe: true };
}

function logSecurityEvent(req, category, reason) {
    try {
        logAction({
            userId: req.user?.id || null,
            action: `حظر محاولة مشبوهة (${category})`,
            targetType: 'security',
            targetId: req.path || '/',
            details: `${reason} | المسار: ${req.method} ${req.path}`,
            severity: 'critical',
            req
        }).catch(() => {});
    } catch (_) {
        // Non-blocking audit log
    }
}

/**
 * حماية الروابط، ترويسة Host، ومعاملات الاستعلام من التلاعب
 */
exports.urlAndHostShield = (req, res, next) => {
    const rawUrl = req.originalUrl || req.url || '';

    if (rawUrl.length > MAX_URL_LENGTH) {
        logSecurityEvent(req, 'URL Tampering', 'تجاوز الطول المسموح للرابط');
        return res.status(414).json({
            success: false,
            message: 'الرابط المطلوب طويل جداً أو غير صالح'
        });
    }

    for (const pattern of PATH_TAMPER_PATTERNS) {
        if (pattern.test(rawUrl)) {
            logSecurityEvent(req, 'Path Traversal', `محاولة تلاعب بالمسار: ${rawUrl.slice(0, 120)}`);
            return res.status(400).json({
                success: false,
                message: 'تم حظر الطلب لاحتواء الرابط على محارف أو مسارات مشبوهة'
            });
        }
    }

    // التحقق أيضاً بعد فك الترميز لمنع التهريب متعدد الطبقات (Double/Malformed URL encoding)
    try {
        const decodedUrl = decodeURIComponent(rawUrl);
        if (/\0|\.\.[\\/]/.test(decodedUrl)) {
            logSecurityEvent(req, 'Path Traversal', `محاولة تلاعب مرمّزة بالمسار: ${rawUrl.slice(0, 120)}`);
            return res.status(400).json({
                success: false,
                message: 'تم حظر الطلب لاحتواء الرابط على محارف أو مسارات مشبوهة'
            });
        }
    } catch (_) {
        logSecurityEvent(req, 'Malformed URL Encoding', `ترميز URL غير صالح: ${rawUrl.slice(0, 120)}`);
        return res.status(400).json({
            success: false,
            message: 'صيغة الرابط المطلوب غير صالحة'
        });
    }

    // التحقق من ترويسة Host عند ضبط ALLOWED_HOSTS في بيئة الإنتاج (مع استثناء فحص صحة Docker المحلي)
    const allowedHostsRaw = process.env.ALLOWED_HOSTS;
    if (allowedHostsRaw && allowedHostsRaw.trim().length > 0) {
        const allowedHosts = allowedHostsRaw
            .split(',')
            .map((h) => h.trim().toLowerCase())
            .filter(Boolean);
        const reqHost = String(req.headers.host || '').split(':')[0].toLowerCase();
        const isLocalHealthcheck = req.path === '/health' && (reqHost === '127.0.0.1' || reqHost === 'localhost');
        if (!isLocalHealthcheck && reqHost && !allowedHosts.includes(reqHost)) {
            logSecurityEvent(req, 'Host Header Tampering', `ترويسة Host غير مصرح بها: ${reqHost}`);
            return res.status(403).json({
                success: false,
                message: 'عنوان الاستضافة (Host) غير مصرح به'
            });
        }
    }

    // منع HTTP Parameter Pollution في المعاملات الحساسة
    if (req.query && typeof req.query === 'object') {
        for (const [qKey, qVal] of Object.entries(req.query)) {
            if (Array.isArray(qVal) && SCALAR_QUERY_KEYS.has(qKey)) {
                logSecurityEvent(req, 'Parameter Pollution', `تكرار مشبوه للمعامل ${qKey}`);
                return res.status(400).json({
                    success: false,
                    message: 'صيغة معاملات البحث في الرابط غير صالحة'
                });
            }
        }
    }

    next();
};

/**
 * فحص وحماية مدخلات الطلب (params, query, body) من SQLi / XSS / Prototype Pollution / Open Redirect
 */
exports.inputSecurityShield = (req, res, next) => {
    const targets = [
        ['params', req.params],
        ['query', req.query],
        ['body', req.body]
    ];

    for (const [section, payload] of targets) {
        if (!payload) continue;
        const verdict = inspectValue(payload, section, 0);
        if (!verdict.safe) {
            logSecurityEvent(req, verdict.category || 'Suspicious Input', verdict.reason);
            return res.status(400).json({
                success: false,
                message: 'تم رفض الطلب لاحتوائه على مدخلات أو روابط مشبوهة غير آمنة'
            });
        }
    }

    next();
};
