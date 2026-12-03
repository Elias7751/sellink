const nodemailer = require('nodemailer');

function createTransporter() {
    const host = process.env.SMTP_HOST;
    const port = parseInt(process.env.SMTP_PORT || '587', 10);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !user || !pass) {
        return null;
    }

    return nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass }
    });
}

/**
 * إرسال بريد إلكتروني آلي (OTP أو إشعار)
 */
async function sendEmail({ to, subject, html, text }) {
    if (!to) {
        return { sent: false, skipped: true, reason: 'No recipient email' };
    }

    const transporter = createTransporter();
    if (!transporter) {
        console.info(`[Email Service] لم يتم ضبط إعدادات SMTP في .env — البريد إلى ${to}: ${subject}`);
        return { sent: false, skipped: true, reason: 'SMTP not configured' };
    }

    try {
        const from = process.env.SMTP_FROM || `"Sellink" <${process.env.SMTP_USER}>`;
        const info = await transporter.sendMail({
            from,
            to,
            subject,
            text,
            html
        });
        return { sent: true, messageId: info.messageId };
    } catch (error) {
        console.error('[Email Service] فشل إرسال البريد:', error.message);
        return { sent: false, error: error.message };
    }
}

module.exports = { sendEmail };
