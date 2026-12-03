const cloudinary = require('cloudinary').v2;
const { Readable } = require('stream');

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

/**
 * Upload buffer directly to Cloudinary using streaming (memory-safe & auto-compressed)
 * @param {Buffer} buffer - File buffer from Multer
 * @param {string} folder - Folder name in Cloudinary (e.g. 'products', 'stores', 'avatars')
 * @param {object} options - Custom Cloudinary options
 * @returns {Promise<{ url: string, secure_url: string, public_id: string }>}
 */
const uploadBufferToCloudinary = (buffer, folder = 'general', options = {}) => {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: `sellink/${folder}`,
                resource_type: 'image',
                transformation: [
                    { quality: 'auto', fetch_format: 'auto' } // ضغط ذكي وتحويل لتنسيق WebP الخفيف على المعالج والشبكة
                ],
                ...options
            },
            (error, result) => {
                if (error) return reject(error);
                resolve({
                    url: result.secure_url || result.url,
                    secure_url: result.secure_url,
                    public_id: result.public_id,
                    width: result.width,
                    height: result.height,
                    format: result.format
                });
            }
        );

        const readableStream = Readable.from(buffer);
        readableStream.pipe(uploadStream);
    });
};

/**
 * Delete image from Cloudinary by public ID
 * @param {string} publicId
 * @returns {Promise<any>}
 */
const deleteFromCloudinary = async (publicId) => {
    if (!publicId) return;
    try {
        return await cloudinary.uploader.destroy(publicId);
    } catch (error) {
        console.error('Cloudinary Delete Error:', error);
    }
};

module.exports = {
    cloudinary,
    uploadBufferToCloudinary,
    deleteFromCloudinary
};
