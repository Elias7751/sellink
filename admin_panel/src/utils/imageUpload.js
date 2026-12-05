import api from '../api/axios';

export const resolveMediaUrl = (raw) => {
    const val = (raw || '').toString().trim();
    if (!val) return '';
    if (val.startsWith('data:image') || val.startsWith('http://') || val.startsWith('https://')) {
        return val;
    }
    if (val.startsWith('/')) {
        try {
            const origin = new URL(api.defaults.baseURL || window.location.origin).origin;
            return `${origin}${val}`;
        } catch {
            return val;
        }
    }
    return val;
};

export const compressImageFile = (file, maxSize = 1024, quality = 0.84) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
        reader.onload = () => {
            const img = new window.Image();
            img.onerror = () => reject(new Error('الملف المختار ليس صورة صالحة'));
            img.onload = () => {
                let { width, height } = img;
                if (width > maxSize || height > maxSize) {
                    const ratio = Math.min(maxSize / width, maxSize / height);
                    width = Math.round(width * ratio);
                    height = Math.round(height * ratio);
                }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                let mimeType = 'image/webp';
                let dataUrl = canvas.toDataURL(mimeType, quality);
                if (!dataUrl.startsWith('data:image/webp')) {
                    mimeType = 'image/jpeg';
                    dataUrl = canvas.toDataURL(mimeType, quality);
                }
                const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
                canvas.toBlob(
                    (blob) => resolve({ dataUrl, blob, ext }),
                    mimeType,
                    quality
                );
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
};

export const compressAndUploadWebp = async (file, folder = 'general', maxSize = 1024) => {
    const { dataUrl, blob, ext } = await compressImageFile(file, maxSize);
    if (!blob) return dataUrl;

    try {
        const uploadBody = new FormData();
        uploadBody.append('image', blob, `${folder}.${ext || 'webp'}`);
        uploadBody.append('folder', folder);
        const uploadRes = await api.post('/upload/single', uploadBody, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        return uploadRes.data?.data?.secure_url || uploadRes.data?.data?.url || dataUrl;
    } catch {
        return dataUrl;
    }
};
