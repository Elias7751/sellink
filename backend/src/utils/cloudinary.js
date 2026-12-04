const cloudinary = require('cloudinary').v2;
const { Readable } = require('stream');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const isCloudinaryConfigured = () =>
    Boolean(
        process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
    );

if (isCloudinaryConfigured()) {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET
    });
}

const sanitizeFolder = (folder = 'general') =>
    String(folder || 'general')
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 40) || 'general';

const saveBufferLocally = async (buffer, folder = 'general', mimetype = 'image/webp') => {
    const safeFolder = sanitizeFolder(folder);
    const extMap = {
        'image/webp': 'webp',
        'image/png': 'png',
        'image/gif': 'gif',
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg'
    };
    const ext = extMap[mimetype] || 'webp';
    const uploadsDir = path.join(__dirname, '..', '..', 'uploads', safeFolder);
    await fs.promises.mkdir(uploadsDir, { recursive: true });
    const fileName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const fullPath = path.join(uploadsDir, fileName);
    await fs.promises.writeFile(fullPath, buffer);
    const relativeUrl = `/uploads/${safeFolder}/${fileName}`;
    return {
        url: relativeUrl,
        secure_url: relativeUrl,
        public_id: `${safeFolder}/${fileName}`,
        format: ext
    };
};

/**
 * Upload buffer directly to Cloudinary as compressed WebP (with local disk fallback)
 * @param {Buffer} buffer - File buffer from Multer
 * @param {string} folder - Folder name (e.g. 'products', 'stores', 'categories', 'avatars')
 * @param {object} options - Custom Cloudinary options or mimetype metadata
 * @returns {Promise<{ url: string, secure_url: string, public_id: string }>}
 */
const uploadBufferToCloudinary = (buffer, folder = 'general', options = {}) => {
    const safeFolder = sanitizeFolder(folder);
    const { mimetype, ...cloudinaryOptions } = options || {};

    if (!isCloudinaryConfigured()) {
        return saveBufferLocally(buffer, safeFolder, mimetype);
    }

    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: `sellink/${safeFolder}`,
                resource_type: 'image',
                format: 'webp',
                transformation: [
                    { quality: 'auto:good', width: 1200, crop: 'limit' }
                ],
                ...cloudinaryOptions
            },
            async (error, result) => {
                if (error) {
                    // Fallback آمن للتخزين المحلي في حال تعذر الوصول إلى Cloudinary مؤقتاً
                    try {
                        const localResult = await saveBufferLocally(buffer, safeFolder, mimetype);
                        return resolve(localResult);
                    } catch (fsErr) {
                        return reject(error);
                    }
                }
                resolve({
                    url: result.secure_url || result.url,
                    secure_url: result.secure_url,
                    public_id: result.public_id,
                    width: result.width,
                    height: result.height,
                    format: result.format || 'webp'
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
    if (!publicId || !isCloudinaryConfigured()) return;
    try {
        return await cloudinary.uploader.destroy(publicId);
    } catch (error) {
        console.error('Cloudinary Delete Error:', error);
    }
};

module.exports = {
    cloudinary,
    isCloudinaryConfigured,
    uploadBufferToCloudinary,
    deleteFromCloudinary
};
