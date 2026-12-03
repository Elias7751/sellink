const { Op } = require('sequelize');
const User = require('../users/user.model');
const Order = require('../orders/order.model');
const FAQ = require('../support/faq.model');
const WhatsAppService = require('../../utils/whatsapp');
const { generateOtp, normalizePhoneKey } = require('../../services/otp.service');

/**
 * إرسال رسالة نصية عبر Meta WhatsApp Cloud API الرسمي
 */
async function sendWhatsAppMessage(toPhone, text) {
    const token = process.env.WHATSAPP_CLOUD_TOKEN;
    const phoneId = process.env.WHATSAPP_PHONE_ID;
    const recipient = WhatsAppService.formatPhoneNumber(toPhone);

    if (!token || !phoneId) {
        console.info(`[WhatsApp Bot] لم يتم ضبط WHATSAPP_CLOUD_TOKEN أو WHATSAPP_PHONE_ID — الرد إلى ${recipient}: ${text}`);
        return { sent: false, simulated: true, to: recipient, text };
    }

    try {
        const res = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                messaging_product: 'whatsapp',
                to: recipient,
                type: 'text',
                text: { body: text }
            })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            console.error('[WhatsApp Bot] خطأ في الإرسال:', res.status, data);
            return { sent: false, status: res.status, data };
        }
        return { sent: true, data };
    } catch (error) {
        console.error('[WhatsApp Bot] خطأ اتصال:', error.message);
        return { sent: false, error: error.message };
    }
}

/**
 * استدعاء Gemini AI للرد على استفسارات العملاء بالاعتماد على الأسئلة الشائعة
 */
async function generateAiReply(userMessage, faqs) {
    const apiKey = process.env.GEMINI_API_KEY;
    const faqContext = faqs
        .map((f, i) => `${i + 1}. س: ${f.questionAr}\n   ج: ${f.answerAr}`)
        .join('\n');

    if (!apiKey) {
        // مطابقة ذكية محلية مع الأسئلة الشائعة عند عدم وجود مفتاح Gemini
        const lower = userMessage.toLowerCase();
        const match = faqs.find((f) => {
            const words = (f.questionAr || '').split(/\s+/).filter((w) => w.length > 3);
            return words.some((w) => lower.includes(w.toLowerCase()));
        });
        if (match) {
            return match.answerAr;
        }
        return 'مرحباً بك في منصة Sellink! يمكنك الاستفسار عن:\n• حالة طلبك (أرسل رقم الطلب مثل ORD-123456)\n• استعادة كلمة المرور (أرسل: نسيت كلمة السر)\n• أو تواصل مع فريق الدعم من داخل التطبيق.';
    }

    try {
        const systemPrompt = `أنت مساعد خدمة العملاء الذكي لمنصة التجارة الإلكترونية Sellink.
أجب باللغة العربية بأسلوب مختصر، ودود، وواضح.
استخدم الأسئلة الشائعة التالية إن كانت مرتبطة بسؤال المستخدم، ولا تخترع أسعاراً أو سياسات غير موجودة:
${faqContext || 'لا توجد أسئلة شائعة مسجلة حالياً.'}
إذا طلب المستخدم استعادة كلمة المرور، أخبره بإرسال عبارة "نسيت كلمة السر".`;

        const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [
                        {
                            role: 'user',
                            parts: [{ text: `${systemPrompt}\n\nرسالة العميل: ${userMessage}` }]
                        }
                    ]
                })
            }
        );

        const data = await res.json().catch(() => ({}));
        const aiText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        return aiText || 'مرحباً بك في Sellink! كيف يمكننا مساعدتك اليوم؟';
    } catch (error) {
        console.error('[WhatsApp AI] Gemini error:', error.message);
        return 'مرحباً بك في Sellink! نواجه ضغطاً مؤقتاً، يمكنك إرسال رقم طلبك أو فتح تذكرة دعم من التطبيق.';
    }
}

/**
 * معالجة الرسالة الواردة وتحديد المسار المناسب (كلمة السر / متابعة طلب / ذكاء اصطناعي)
 */
async function handleIncomingWhatsApp({ fromPhone, text }) {
    const cleanText = String(text || '').trim();
    const localDigits = normalizePhoneKey(fromPhone);

    // 1. حالة نسيان أو استعادة كلمة المرور
    const isPasswordIntent = /(نسيت|كلمة\s*(ال)?سر|كلمة\s*(ال)?مرور|استعادة|تغيير\s*كلمة|password|reset|otp)/i.test(cleanText);
    if (isPasswordIntent) {
        const user = await User.findOne({
            where: {
                phone: { [Op.like]: `%${localDigits}` }
            }
        });

        if (!user) {
            const reply = 'عذراً، لم نجد حساباً مسجلاً في Sellink بهذا الرقم. تأكد من الرقم أو أنشئ حساباً جديداً من التطبيق.';
            return { intent: 'password_reset_not_found', reply };
        }

        const otp = generateOtp(user.phone, 'reset_password');
        const reply = `مرحباً ${user.fullName}،\nرمز استعادة كلمة المرور الخاص بحسابك في *Sellink* هو:\n\n*${otp}*\n\n(صالح لمدة 10 دقائق — لا تشاركه مع أحد).`;
        return { intent: 'password_reset', reply, otpDebug: process.env.NODE_ENV !== 'production' ? otp : undefined };
    }

    // 2. حالة الاستعلام عن طلب برقم ORD-...
    const orderMatch = cleanText.match(/ORD-\d+/i);
    if (orderMatch) {
        const orderNumber = orderMatch[0].toUpperCase();
        const order = await Order.findOne({ where: { orderNumber } });
        if (!order) {
            return {
                intent: 'order_not_found',
                reply: `لم يتم العثور على طلب بالرقم #${orderNumber}. يرجى التأكد من الرقم.`
            };
        }

        const statusMap = {
            pending: 'قيد المراجعة',
            new: 'قيد المراجعة',
            preparing: 'جاري التجهيز',
            on_the_way: 'في الطريق للتوصيل',
            delivered: 'تم التوصيل',
            cancelled: 'ملغي'
        };
        let reply = `حالة الطلب *#${order.orderNumber}*: ${statusMap[order.status] || order.status}\nالإجمالي: ${order.totalAmount} ريال`;
        if (order.driverName) {
            reply += `\nالمندوب: ${order.driverName} (${order.driverPhone || ''})`;
        }
        if (order.estimatedMinutes) {
            reply += `\nالوقت المتوقع للوصول: ${order.estimatedMinutes} دقيقة`;
        }
        return { intent: 'order_status', reply };
    }

    // 3. الاستفسارات العامة عبر الذكاء الاصطناعي والأسئلة الشائعة
    const faqs = await FAQ.findAll({ where: { isActive: true }, limit: 20 }).catch(() => []);
    const reply = await generateAiReply(cleanText, faqs);
    return { intent: 'ai_support', reply };
}

module.exports = {
    sendWhatsAppMessage,
    handleIncomingWhatsApp
};
