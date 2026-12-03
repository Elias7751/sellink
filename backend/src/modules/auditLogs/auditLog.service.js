const AuditLog = require('./auditLog.model');

exports.logAction = async ({
    userId = null,
    action,
    targetType,
    targetId = null,
    details,
    severity = 'info',
    metadata = null,
    req = null
}) => {
    try {
        let ipAddress = null;
        if (req) {
            const forwarded = req.headers['x-forwarded-for'];
            ipAddress = forwarded
                ? String(forwarded).split(',')[0].trim()
                : (req.ip || req.socket?.remoteAddress || null);
        }
        await AuditLog.create({
            userId,
            action,
            targetType,
            targetId: targetId ? String(targetId) : null,
            details: typeof details === 'object' ? JSON.stringify(details) : details,
            severity,
            metadata,
            ipAddress
        });
    } catch (error) {
        console.error('Error creating audit log:', error);
    }
};
