import React, { useState, useEffect, useCallback } from 'react';
import {
    Plus,
    Edit,
    Trash2,
    Image as ImageIcon,
    X,
    Upload,
    Eye,
    EyeOff,
    CheckCircle2,
    AlertCircle
} from 'lucide-react';
import api from '../api/axios';
import ConfirmDialog from '../components/ConfirmDialog';

const EMPTY_FORM = {
    nameAr: '',
    nameEn: '',
    description: '',
    image: '',
    sortOrder: 0,
    isActive: true
};

/**
 * تصغير وضغط الصورة قبل الرفع أو التضمين لتقليل الحجم والحفاظ على سرعة التطبيق
 */
const compressImageFile = (file, maxSize = 512, quality = 0.84) => {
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

const Categories = () => {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);
    const [formData, setFormData] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [feedback, setFeedback] = useState(null);
    const [modalError, setModalError] = useState('');
    const [deleteTarget, setDeleteTarget] = useState(null);

    const showFeedback = useCallback((type, text) => {
        setFeedback({ type, text });
        setTimeout(() => setFeedback(null), 5000);
    }, []);

    const fetchCategories = useCallback(async () => {
        try {
            setLoading(true);
            let response;
            try {
                response = await api.get('/categories/admin');
            } catch (adminErr) {
                if (adminErr.response?.status === 404) {
                    response = await api.get('/categories');
                } else {
                    throw adminErr;
                }
            }
            setCategories(response.data?.data || []);
        } catch (error) {
            console.error('Error fetching categories:', error);
            showFeedback('error', error.response?.data?.message || 'تعذر جلب الأقسام.');
        } finally {
            setLoading(false);
        }
    }, [showFeedback]);

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);

    const handleOpenAddModal = () => {
        setEditingCategory(null);
        setFormData({ ...EMPTY_FORM, sortOrder: categories.length });
        setModalError('');
        setShowModal(true);
    };

    const handleOpenEditModal = (category) => {
        setEditingCategory(category);
        setFormData({
            nameAr: category.nameAr || '',
            nameEn: category.nameEn || '',
            description: category.description || '',
            image: category.image || '',
            sortOrder: category.sortOrder ?? 0,
            isActive: category.isActive !== false
        });
        setModalError('');
        setShowModal(true);
    };

    const handleImageChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setModalError('');
        setUploadingImage(true);
        try {
            const { dataUrl, blob, ext } = await compressImageFile(file);
            let finalUrl = dataUrl;

            // محاولة الرفع إلى Cloudinary عبر السيرفر إن كان مفعّلاً، وإلا اعتماد الصورة المضغوطة (WebP) مباشرة
            if (blob) {
                try {
                    const uploadBody = new FormData();
                    uploadBody.append('image', blob, `category.${ext || 'webp'}`);
                    uploadBody.append('folder', 'categories');
                    const uploadRes = await api.post('/upload/single', uploadBody, {
                        headers: { 'Content-Type': 'multipart/form-data' }
                    });
                    const cloudUrl = uploadRes.data?.data?.secure_url || uploadRes.data?.data?.url;
                    if (cloudUrl) {
                        finalUrl = cloudUrl;
                    }
                } catch {
                    // Cloudinary غير مهيأ — الاستمرار بالصورة المضغوطة (Base64)
                }
            }

            setFormData((prev) => ({ ...prev, image: finalUrl }));
        } catch (err) {
            setModalError(err.message || 'تعذر معالجة الصورة المختارة.');
        } finally {
            setUploadingImage(false);
            e.target.value = '';
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setModalError('');
        setSaving(true);
        try {
            const payload = {
                nameAr: formData.nameAr.trim(),
                nameEn: formData.nameEn.trim() || null,
                description: formData.description.trim() || null,
                image: formData.image.trim() || null,
                sortOrder: Number(formData.sortOrder) || 0,
                isActive: Boolean(formData.isActive)
            };

            if (editingCategory) {
                await api.put(`/categories/${editingCategory.id}`, payload);
                showFeedback('success', 'تم تحديث القسم بنجاح.');
            } else {
                await api.post('/categories', payload);
                showFeedback('success', 'تم إضافة القسم بنجاح.');
            }
            setShowModal(false);
            setFormData(EMPTY_FORM);
            await fetchCategories();
        } catch (error) {
            const msg = error.response?.data?.message || 'حدث خطأ أثناء حفظ القسم.';
            setModalError(msg);
        } finally {
            setSaving(false);
        }
    };

    const handleToggleActive = async (category) => {
        try {
            await api.put(`/categories/${category.id}`, { isActive: !category.isActive });
            showFeedback('success', category.isActive ? 'تم إخفاء القسم عن العملاء.' : 'تم تفعيل القسم للعملاء.');
            await fetchCategories();
        } catch (error) {
            showFeedback('error', error.response?.data?.message || 'تعذر تغيير حالة القسم.');
        }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            await api.delete(`/categories/${deleteTarget.id}`);
            showFeedback('success', `تم حذف القسم "${deleteTarget.nameAr}" بنجاح.`);
            await fetchCategories();
        } catch (error) {
            showFeedback('error', error.response?.data?.message || 'تعذر حذف القسم.');
        } finally {
            setDeleteTarget(null);
        }
    };

    if (loading) return <div style={{ padding: '32px' }}>جاري التحميل...</div>;

    return (
        <div>
            <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                    <h1 className="page-title">إدارة الأقسام والتصنيفات</h1>
                    <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
                        أضف الأقسام وارفع صورها وتحكم بترتيبها وظهورها مباشرة في تطبيق العميل
                    </p>
                </div>
                <button type="button" className="btn btn-primary" onClick={handleOpenAddModal}>
                    <Plus size={18} />
                    إضافة قسم جديد
                </button>
            </div>

            {feedback && (
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '12px 16px',
                        borderRadius: '10px',
                        marginBottom: '20px',
                        background: feedback.type === 'success' ? 'var(--success-soft)' : 'var(--danger-soft)',
                        color: feedback.type === 'success' ? 'var(--success)' : 'var(--danger)',
                        fontWeight: 600,
                        fontSize: '14px'
                    }}
                >
                    {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                    <span>{feedback.text}</span>
                </div>
            )}

            <div className="glass-card">
                <div className="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>الصورة</th>
                                <th>اسم القسم (عربي)</th>
                                <th>الاسم (إنجليزي)</th>
                                <th>الوصف</th>
                                <th>الترتيب</th>
                                <th>الحالة</th>
                                <th>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {categories.map((category) => (
                                <tr key={category.id}>
                                    <td>
                                        <div
                                            style={{
                                                width: '54px',
                                                height: '54px',
                                                borderRadius: '12px',
                                                background: 'var(--surface-alt)',
                                                border: '1px solid var(--border-color)',
                                                overflow: 'hidden',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center'
                                            }}
                                        >
                                            {category.image ? (
                                                <img
                                                    src={category.image}
                                                    alt={category.nameAr}
                                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                />
                                            ) : (
                                                <ImageIcon size={22} color="var(--text-muted)" />
                                            )}
                                        </div>
                                    </td>
                                    <td style={{ fontWeight: 'bold' }}>{category.nameAr}</td>
                                    <td dir="ltr" style={{ textAlign: 'right' }}>{category.nameEn || '—'}</td>
                                    <td style={{ maxWidth: '240px', color: 'var(--text-muted)', fontSize: '13px' }}>
                                        {category.description || '—'}
                                    </td>
                                    <td>{category.sortOrder ?? 0}</td>
                                    <td>
                                        <span className={`badge ${category.isActive ? 'badge-success' : 'badge-danger'}`}>
                                            {category.isActive ? 'مفعّل' : 'مخفي'}
                                        </span>
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                            <button
                                                type="button"
                                                onClick={() => handleToggleActive(category)}
                                                className="btn btn-secondary"
                                                style={{ padding: '6px', minWidth: 'auto' }}
                                                title={category.isActive ? 'إخفاء عن العملاء' : 'تفعيل للعملاء'}
                                            >
                                                {category.isActive ? <EyeOff size={16} /> : <Eye size={16} />}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleOpenEditModal(category)}
                                                className="btn btn-secondary"
                                                style={{ padding: '6px', minWidth: 'auto' }}
                                                title="تعديل القسم"
                                            >
                                                <Edit size={16} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setDeleteTarget(category)}
                                                className="btn btn-ghost-danger"
                                                style={{ padding: '6px', minWidth: 'auto' }}
                                                title="حذف القسم"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {categories.length === 0 && (
                                <tr>
                                    <td colSpan="7" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                                        لا توجد أقسام حالياً — اضغط «إضافة قسم جديد» لإنشاء الأقسام الخاصة بمنصتك
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {showModal && (
                <div className="modal-overlay" style={{ overflowY: 'auto', padding: '20px' }}>
                    <div className="glass-card modal-content" style={{ width: '100%', maxWidth: '540px', maxHeight: '90vh', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <h2 style={{ margin: 0 }}>{editingCategory ? 'تعديل القسم' : 'إضافة قسم جديد'}</h2>
                            <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary" style={{ padding: '6px' }}>
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                                <div className="input-group">
                                    <label>اسم القسم (عربي) *</label>
                                    <input
                                        type="text"
                                        className="input-field"
                                        required
                                        placeholder="مثال: إلكترونيات وهواتف"
                                        value={formData.nameAr}
                                        onChange={(e) => setFormData({ ...formData, nameAr: e.target.value })}
                                    />
                                </div>
                                <div className="input-group">
                                    <label>الاسم (إنجليزي - اختياري)</label>
                                    <input
                                        type="text"
                                        className="input-field"
                                        dir="ltr"
                                        placeholder="Electronics"
                                        value={formData.nameEn}
                                        onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="input-group">
                                <label>الوصف (اختياري)</label>
                                <textarea
                                    className="input-field"
                                    rows="2"
                                    placeholder="وصف مختصر يظهر مع تفاصيل القسم"
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                <div className="input-group">
                                    <label>ترتيب العرض</label>
                                    <input
                                        type="number"
                                        className="input-field"
                                        min="0"
                                        value={formData.sortOrder}
                                        onChange={(e) => setFormData({ ...formData, sortOrder: e.target.value })}
                                    />
                                </div>
                                <div className="input-group">
                                    <label>حالة الظهور للعميل</label>
                                    <select
                                        className="input-field"
                                        value={formData.isActive ? 'true' : 'false'}
                                        onChange={(e) => setFormData({ ...formData, isActive: e.target.value === 'true' })}
                                    >
                                        <option value="true">مفعّل (يظهر للعملاء)</option>
                                        <option value="false">مخفي مؤقتاً</option>
                                    </select>
                                </div>
                            </div>

                            <div className="input-group">
                                <label>صورة القسم (تظهر للعميل في التطبيق)</label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                                    <div
                                        style={{
                                            width: '86px',
                                            height: '86px',
                                            borderRadius: '16px',
                                            background: 'var(--surface-alt)',
                                            border: '1px dashed var(--border-strong)',
                                            overflow: 'hidden',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0
                                        }}
                                    >
                                        {formData.image ? (
                                            <img src={formData.image} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        ) : (
                                            <ImageIcon size={28} color="var(--text-muted)" />
                                        )}
                                    </div>

                                    <div style={{ flex: 1, minWidth: '200px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        <label
                                            className="btn btn-secondary"
                                            style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                                        >
                                            <Upload size={16} />
                                            {uploadingImage ? 'جاري معالجة الصورة...' : 'رفع صورة من الجهاز'}
                                            <input
                                                type="file"
                                                accept="image/png,image/jpeg,image/webp,image/gif"
                                                hidden
                                                onChange={handleImageChange}
                                                disabled={uploadingImage}
                                            />
                                        </label>

                                        <input
                                            type="url"
                                            className="input-field"
                                            dir="ltr"
                                            placeholder="أو الصق رابط صورة مباشر https://..."
                                            style={{ margin: 0, fontSize: '12.5px' }}
                                            value={formData.image.startsWith('data:') ? '' : formData.image}
                                            onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                                        />

                                        {formData.image && (
                                            <button
                                                type="button"
                                                className="btn btn-ghost-danger"
                                                style={{ padding: '4px 10px', fontSize: '12px', alignSelf: 'flex-start' }}
                                                onClick={() => setFormData({ ...formData, image: '' })}
                                            >
                                                إزالة الصورة
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {modalError && (
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '10px',
                                        padding: '11px 14px',
                                        borderRadius: '10px',
                                        marginBottom: '14px',
                                        background: 'var(--danger-soft)',
                                        color: 'var(--danger)',
                                        fontWeight: 600,
                                        fontSize: '13.5px'
                                    }}
                                >
                                    <AlertCircle size={18} style={{ flexShrink: 0 }} />
                                    <span>{modalError}</span>
                                </div>
                            )}

                            <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
                                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving || uploadingImage}>
                                    {saving ? 'جاري الحفظ...' : editingCategory ? 'حفظ التعديلات' : 'إضافة القسم'}
                                </button>
                                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary" style={{ flex: 1 }}>
                                    إلغاء
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmDialog
                open={!!deleteTarget}
                title="حذف القسم"
                message={`هل أنت متأكد من حذف القسم "${deleteTarget?.nameAr || ''}" نهائياً؟`}
                confirmLabel="حذف القسم"
                cancelLabel="إلغاء"
                variant="danger"
                onConfirm={confirmDelete}
                onCancel={() => setDeleteTarget(null)}
            />
        </div>
    );
};

export default Categories;
