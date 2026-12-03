const ApiError = require('../utils/ApiError');

const errorHandler = (err, req, res, next) => {
    let error = err;

    if (!(error instanceof ApiError)) {
        const statusCode = error.statusCode || error.status || 500;
        const message = error.message || 'خطأ داخلي في الخادم';
        error = new ApiError(statusCode, message, false, err.stack);
    }

    const response = {
        success: false,
        message: error.message,
        ...(process.env.NODE_ENV !== 'production' && { stack: error.stack })
    };

    // معالجة استثناءات JSON غير الصالح أو الحمولة الزائدة
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        response.message = 'صيغة البيانات المرسلة (JSON) غير صالحة';
        error.statusCode = 400;
    } else if (err.type === 'entity.too.large') {
        response.message = 'حجم البيانات المرسلة يتجاوز الحد المسموح به';
        error.statusCode = 413;
    } else if (err.name === 'SequelizeUniqueConstraintError') {
        response.message = 'البيانات المدخلة موجودة بالفعل (رقم الهاتف أو البريد الإلكتروني مستخدم)';
        error.statusCode = 400;
    } else if (err.name === 'SequelizeValidationError') {
        response.message = err.errors.map((e) => e.message).join('، ');
        error.statusCode = 400;
    } else if (err.name === 'SequelizeForeignKeyConstraintError') {
        response.message = 'لا يمكن إتمام العملية لوجود بيانات مرتبطة أو مرجع غير صالح';
        error.statusCode = 400;
    } else if (err.name === 'SequelizeDatabaseError') {
        response.message = 'صيغة المعرّف أو القيمة المدخلة غير صالحة';
        error.statusCode = 400;
    } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
        response.message = 'رمز التحقق غير صالح أو منتهي الصلاحية';
        error.statusCode = 401;
    }

    res.status(error.statusCode || 500).json(response);
};

module.exports = errorHandler;
