const crypto = require('crypto');

const otpStore = new Map();
const OTP_TTL_MS = 10 * 60 * 1000; // 10 دقائق

/**
 * استخراج الأرقام فقط وتوحيد صيغة الهاتف المحلية/الدولية للمطابقة
 */
function normalizePhoneKey(phone) {
    if (!phone) return '';
    const raw = String(phone).trim();
    if (raw.includes('@')) {
        return raw.toLowerCase();
    }
    let digits = raw.replace(/\D/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.startsWith('967') && digits.length > 9) {
        digits = digits.slice(3);
    }
    if (digits.startsWith('0') && digits.length > 9) {
        digits = digits.slice(1);
    }
    return digits;
}

/**
 * توليد رمز تحقق (OTP) مكون من 6 أرقام وحفظه مؤقتاً
 */
function generateOtp(phone, purpose = 'reset_password') {
    const key = `${purpose}:${normalizePhoneKey(phone)}`;
    const code = String(crypto.randomInt(100000, 999999));
    otpStore.set(key, {
        code,
        expiresAt: Date.now() + OTP_TTL_MS,
        attempts: 0
    });
    return code;
}

/**
 * التحقق من صحة رمز OTP
 */
function verifyOtp(phone, code, purpose = 'reset_password') {
    const key = `${purpose}:${normalizePhoneKey(phone)}`;
    const entry = otpStore.get(key);
    if (!entry) {
        return { valid: false, message: 'رمز التحقق غير موجود أو منتهي الصلاحية' };
    }
    if (Date.now() > entry.expiresAt) {
        otpStore.delete(key);
        return { valid: false, message: 'انتهت صلاحية رمز التحقق، يرجى طلب رمز جديد' };
    }
    if (entry.attempts >= 5) {
        otpStore.delete(key);
        return { valid: false, message: 'تم تجاوز عدد محاولات إدخال الرمز، يرجى طلب رمز جديد' };
    }
    if (String(entry.code) !== String(code).trim()) {
        entry.attempts += 1;
        return { valid: false, message: 'رمز التحقق غير صحيح' };
    }
    otpStore.delete(key);
    return { valid: true };
}

module.exports = {
    normalizePhoneKey,
    generateOtp,
    verifyOtp
};
