const ApiError = require('../../utils/ApiError');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { uploadBufferToCloudinary } = require('../../utils/cloudinary');

// @desc    رفع صورة واحدة (شعار، غلاف، صورة منتج، صورة شخصية)
// @route   POST /api/v1/upload/single
// @access  Private
exports.uploadSingle = asyncHandler(async (req, res, next) => {
    if (!req.file) {
        return next(new ApiError(400, 'يرجى اختيار ملف الصورة لرفعه'));
    }

    const folder = req.body.folder || 'general';
    const result = await uploadBufferToCloudinary(req.file.buffer, folder, {
        mimetype: req.file.mimetype
    });

    res.status(200).json(
        new ApiResponse(200, result, 'تم رفع الصورة وضغطها بصيغة WebP بنجاح')
    );
});

// @desc    رفع عدة صور (حتى 5 صور دفعة واحدة للمنتجات)
// @route   POST /api/v1/upload/multiple
// @access  Private
exports.uploadMultiple = asyncHandler(async (req, res, next) => {
    if (!req.files || req.files.length === 0) {
        return next(new ApiError(400, 'يرجى اختيار الصور لرفعها'));
    }

    const folder = req.body.folder || 'products';
    const uploadPromises = req.files.map((file) =>
        uploadBufferToCloudinary(file.buffer, folder, {
            mimetype: file.mimetype
        })
    );

    const results = await Promise.all(uploadPromises);

    res.status(200).json(
        new ApiResponse(200, results, 'تم رفع وضغط جميع الصور بنجاح')
    );
});
