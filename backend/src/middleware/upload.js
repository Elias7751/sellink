const multer = require('multer');
const ApiError = require('../utils/ApiError');

// Storage configuration (memory storage with strict size limits)
const storage = multer.memoryStorage();

// Allowed image MIME types
const ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif'
];

// File filter to validate image types strictly
const fileFilter = (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(
            new ApiError(
                400,
                'نوع الملف غير مدعوم. الأنواع المسموح بها هي فقط الصور: JPG, PNG, WEBP, GIF'
            ),
            false
        );
    }
};

// 5MB maximum file size to protect server memory and CPU
const upload = multer({
    storage,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5 MB
    },
    fileFilter
});

/**
 * Wrapper middleware to handle Multer errors cleanly and return ApiError
 */
const handleUpload = (multerMiddleware) => {
    return (req, res, next) => {
        multerMiddleware(req, res, (err) => {
            if (err) {
                if (err instanceof multer.MulterError) {
                    if (err.code === 'LIMIT_FILE_SIZE') {
                        return next(new ApiError(400, 'حجم الملف يتجاوز الحد الأقصى المسموح به (5 ميجابايت)'));
                    }
                    return next(new ApiError(400, `خطأ في رفع الملف: ${err.message}`));
                }
                return next(err);
            }
            next();
        });
    };
};

module.exports = {
    upload,
    handleUpload,
    singleImage: (fieldName) => handleUpload(upload.single(fieldName)),
    multipleImages: (fieldName, maxCount = 5) => handleUpload(upload.array(fieldName, maxCount))
};
