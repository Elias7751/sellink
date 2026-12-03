const ApiResponse = require('../../utils/ApiResponse');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { handleIncomingWhatsApp, sendWhatsAppMessage } = require('./whatsappBot.service');

// @desc    التحقق من Webhook الخاص بـ Meta WhatsApp Cloud API
// @route   GET /api/v1/whatsapp/webhook
// @access  Public
exports.verifyWebhook = (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN || 'sellink_whatsapp_verify';

    if (mode === 'subscribe' && token === expectedToken) {
        return res.status(200).send(challenge);
    }
    return res.sendStatus(403);
};

// @desc    استقبال رسائل واتساب الواردة والرد عليها آلياً بالذكاء الاصطناعي / OTP
// @route   POST /api/v1/whatsapp/webhook
// @access  Public (Meta Webhook)
exports.receiveWebhook = asyncHandler(async (req, res, next) => {
    const entry = req.body?.entry?.[0];
    const change = entry?.changes?.[0]?.value;
    const message = change?.messages?.[0];

    // الرد السريع بـ 200 OK كما تتطلب Meta
    if (!message || message.type !== 'text') {
        return res.sendStatus(200);
    }

    const fromPhone = message.from;
    const text = message.text?.body || '';

    const result = await handleIncomingWhatsApp({ fromPhone, text });
    await sendWhatsAppMessage(fromPhone, result.reply);

    res.sendStatus(200);
});

// @desc    محاكاة رسالة واتساب محلياً للاختبار قبل الرفع
// @route   POST /api/v1/whatsapp/simulate
// @access  Public (Development only)
exports.simulateIncomingMessage = asyncHandler(async (req, res, next) => {
    if (process.env.NODE_ENV === 'production') {
        return next(new ApiError(403, 'مسار المحاكاة متاح في بيئة التطوير فقط'));
    }

    const { phone, message } = req.body;
    if (!phone || !message) {
        return next(new ApiError(400, 'يرجى إرسال رقم الهاتف ونص الرسالة'));
    }

    const result = await handleIncomingWhatsApp({ fromPhone: phone, text: message });
    res.status(200).json(new ApiResponse(200, result, 'تمت محاكاة رد الواتساب الذكي بنجاح'));
});
