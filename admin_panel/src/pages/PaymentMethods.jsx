import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Plus,
    Edit,
    Trash2,
    Wallet,
    Banknote,
    Landmark,
    X,
    Upload,
    Eye,
    EyeOff,
    CheckCircle2,
    AlertCircle,
    Image as ImageIcon
} from 'lucide-react';
import api from '../api/axios';
import ConfirmDialog from '../components/ConfirmDialog';

const EMPTY_FORM = {
    nameAr: '',
    nameEn: '',
    type: 'wallet',
    accountNumber: '',
    accountName: '',
    instructions: '',
    logo: '',
    sortOrder: 0,
    isActive: true
};

const TYPE_META = {
    wallet: { label: 'محفظة إلكترونية', cls: 'badge-info', Icon: Wallet },
    bank_transfer: { label: 'حوالة بنكية', cls: 'badge-warning', Icon: Landmark },
    cash_on_delivery: { label: 'الدفع عند الاستلام', cls: 'badge-success', Icon: Banknote }
};

const compressLogoToWebp = (file, maxSize = 256, quality = 0.85) => {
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

const PaymentMethods = () => {
    const [methods, setMethods] = useState([]);
    const [globalCodEnabled, setGlobalCodEnabled] = useState(true);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingMethod, setEditingMethod] = useState(null);
    const [formData, setFormData] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [uploadingLogo, setUploadingLogo] = useState(false);
    const [togglingCod, setTogglingCod] = useState(false);
    const [feedback, setFeedback] = useState(null);
    const [modalError, setModalError] = useState('');
    const [deleteTarget, setDeleteTarget] = useState(null);

    const showFeedback = useCallback((type, text) => {
        setFeedback({ type, text });
        setTimeout(() => setFeedback(null), 5000);
    }, []);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const [methodsRes, settingsRes] = await Promise.all([
                api.get('/payment-methods/admin'),
                api.get('/settings').catch(() => ({ data: { data: {} } }))
            ]);
            setMethods(methodsRes.data?.data || []);
            const settingsMap = settingsRes.data?.data || {};
            if (settingsMap.globalCodEnabled !== undefined) {
                setGlobalCodEnabled(Boolean(settingsMap.globalCodEnabled));
            }
        } catch (error) {
            console.error('Error fetching payment methods:', error);
            showFeedback('error', error.response?.data?.message || 'تعذر جلب طرق الدفع والمحافظ.');
        } finally {
            setLoading(false);
        }
    }, [showFeedback]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const stats = useMemo(() => {
        const total = methods.length;
        const active = methods.filter((m) => m.isActive).length;
        const wallets = methods.filter((m) => m.type === 'wallet' || m.type === 'bank_transfer').length;
        return { total, active, hidden: total - active, wallets };
    }, [methods]);

    const handleToggleGlobalCod = async () => {
        const nextVal = !globalCodEnabled;
        setTogglingCod(true);
        try {
            await api.put('/settings', { globalCodEnabled: nextVal });
            setGlobalCodEnabled(nextVal);
            showFeedback(
                'success',
                nextVal ? 'تم تفعيل الدفع عند الاستلام على مستوى المنصة.' : 'تم إيقاف الدفع عند الاستلام على مستوى المنصة.'
            );
        } catch (error) {
            showFeedback('error', error.response?.data?.message || 'تعذر تحديث حالة الدفع عند الاستلام.');
        } finally {
            setTogglingCod(false);
        }
    };

    const handleOpenAddModal = () => {
        setEditingMethod(null);
        setFormData({ ...EMPTY_FORM, sortOrder: methods.length });
        setModalError('');
        setShowModal(true);
    };

    const handleOpenEditModal = (method) => {
        setEditingMethod(method);
        setFormData({
            nameAr: method.nameAr || '',
            nameEn: method.nameEn || '',
            type: method.type || 'wallet',
            accountNumber: method.accountNumber || '',
            accountName: method.accountName || '',
            instructions: method.instructions || '',
            logo: method.logo || '',
            sortOrder: method.sortOrder ?? 0,
            isActive: method.isActive !== false
        });
        setModalError('');
        setShowModal(true);
    };

    const handleLogoChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setModalError('');
        setUploadingLogo(true);
        try {
            const { dataUrl, blob, ext } = await compressLogoToWebp(file);
            let finalUrl = dataUrl;
            if (blob) {
                try {
                    const uploadBody = new FormData();
                    uploadBody.append('image', blob, `wallet.${ext || 'webp'}`);
                    uploadBody.append('folder', 'payment-methods');
                    const uploadRes = await api.post('/upload/single', uploadBody, {
                        headers: { 'Content-Type': 'multipart/form-data' }
                    });
                    const cloudUrl = uploadRes.data?.data?.secure_url || uploadRes.data?.data?.url;
                    if (cloudUrl) finalUrl = cloudUrl;
                } catch {
                    // استخدام الصورة المضغوطة WebP مباشرة عند عدم تفعيل Cloudinary
                }
            }
            setFormData((prev) => ({ ...prev, logo: finalUrl }));
        } catch (err) {
            setModalError(err.message || 'تعذر معالجة الشعار المختار.');
        } finally {
            setUploadingLogo(false);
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
                type: formData.type,
                accountNumber: formData.accountNumber.trim() || null,
                accountName: formData.accountName.trim() || null,
                instructions: formData.instructions.trim() || null,
                logo: formData.logo.trim() || null,
                sortOrder: Number(formData.sortOrder) || 0,
                isActive: Boolean(formData.isActive)
            };

            if (editingMethod) {
                await api.put(`/payment-methods/${editingMethod.id}`, payload);
                showFeedback('success', `تم تحديث "${payload.nameAr}" بنجاح.`);
            } else {
                await api.post('/payment-methods', payload);
                showFeedback('success', `تمت إضافة "${payload.nameAr}" بنجاح.`);
            }
            setShowModal(false);
            setFormData(EMPTY_FORM);
            await fetchData();
        } catch (error) {
            setModalError(error.response?.data?.message || 'حدث خطأ أثناء حفظ طريقة الدفع.');
        } finally {
            setSaving(false);
        }
    };

    const handleToggleActive = async (method) => {
        try {
            await api.put(`/payment-methods/${method.id}`, { isActive: !method.isActive });
            showFeedback('success', method.isActive ? `تم إخفاء "${method.nameAr}".` : `تم تفعيل "${method.nameAr}".`);
            await fetchData();
        } catch (error) {
            showFeedback('error', error.response?.data?.message || 'تعذر تغيير حالة التفعيل.');
        }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            await api.delete(`/payment-methods/${deleteTarget.id}`);
            showFeedback('success', `تم حذف "${deleteTarget.nameAr}" نهائياً.`);
            await fetchData();
        } catch (error) {
            showFeedback('error', error.response?.data?.message || 'تعذر حذف طريقة الدفع.');
        } finally {
            setDeleteTarget(null);
        }
    };

    if (loading) return <div style={{ padding: '32px' }}>جاري التحميل...</div>;

    return (
        <div>
            <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                    <h1 className="page-title">إدارة طرق الدفع والمحافظ</h1>
                    <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
                        أضف المحافظ الإلكترونية والحسابات البنكية وعدّلها واحذفها — تظهر التغييرات فوراً للعملاء عند الدفع
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        onClick={handleToggleGlobalCod}
                        disabled={togglingCod}
                        className={`btn ${globalCodEnabled ? 'btn-secondary' : 'btn-primary'}`}
                    >
                        <Banknote size={17} />
                        {globalCodEnabled ? 'إيقاف الدفع عند الاستلام' : 'تفعيل الدفع عند الاستلام'}
                    </button>
                    <button type="button" className="btn btn-primary" onClick={handleOpenAddModal}>
                        <Plus size={18} />
                        إضافة محفظة / طريقة دفع
                    </button>
                </div>
            </div>

            {/* KPI Summary */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginBottom: '20px' }}>
                <div className="glass-card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--primary-soft)', color: 'var(--primary-color)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Wallet size={20} />
                    </div>
                    <div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>إجمالي الطرق والمحافظ</div>
                        <div style={{ fontSize: '20px', fontWeight: 800 }}>{stats.total}</div>
                    </div>
                </div>
                <div className="glass-card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--success-soft)', color: 'var(--success)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <CheckCircle2 size={20} />
                    </div>
                    <div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>المفعّلة للعملاء</div>
                        <div style={{ fontSize: '20px', fontWeight: 800 }}>{stats.active}</div>
                    </div>
                </div>
                <div className="glass-card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--warning-soft)', color: 'var(--warning)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Landmark size={20} />
                    </div>
                    <div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>المحافظ والبنوك</div>
                        <div style={{ fontSize: '20px', fontWeight: 800 }}>{stats.wallets}</div>
                    </div>
                </div>
                <div className="glass-card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: globalCodEnabled ? 'var(--success-soft)' : 'var(--danger-soft)', color: globalCodEnabled ? 'var(--success)' : 'var(--danger)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Banknote size={20} />
                    </div>
                    <div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>الدفع عند الاستلام</div>
                        <div style={{ fontSize: '15px', fontWeight: 800 }}>{globalCodEnabled ? 'مفعّل' : 'متوقف'}</div>
                    </div>
                </div>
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
                                <th>الشعار</th>
                                <th>الاسم</th>
                                <th>النوع</th>
                                <th>رقم الحساب / المحفظة</th>
                                <th>اسم الحساب / التعليمات</th>
                                <th>الترتيب</th>
                                <th>الحالة</th>
                                <th>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {methods.map((method) => {
                                const meta = TYPE_META[method.type] || TYPE_META.wallet;
                                const TypeIcon = meta.Icon;
                                return (
                                    <tr key={method.id}>
                                        <td>
                                            <div
                                                style={{
                                                    width: '48px',
                                                    height: '48px',
                                                    borderRadius: '12px',
                                                    background: 'var(--surface-alt)',
                                                    border: '1px solid var(--border-color)',
                                                    overflow: 'hidden',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}
                                            >
                                                {method.logo ? (
                                                    <img src={method.logo} alt={method.nameAr} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                ) : (
                                                    <TypeIcon size={20} color="var(--primary-color)" />
                                                )}
                                            </div>
                                        </td>
                                        <td>
                                            <div style={{ fontWeight: 'bold' }}>{method.nameAr}</div>
                                            {method.nameEn && (
                                                <div dir="ltr" style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'right' }}>
                                                    {method.nameEn}
                                                </div>
                                            )}
                                        </td>
                                        <td>
                                            <span className={`badge ${meta.cls}`}>{meta.label}</span>
                                        </td>
                                        <td dir="ltr" style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: '13px', fontWeight: 700 }}>
                                            {method.accountNumber || '—'}
                                        </td>
                                        <td style={{ maxWidth: '240px', fontSize: '12.5px' }}>
                                            {method.accountName && <div style={{ fontWeight: 700 }}>{method.accountName}</div>}
                                            <div style={{ color: 'var(--text-muted)' }}>{method.instructions || '—'}</div>
                                        </td>
                                        <td>{method.sortOrder ?? 0}</td>
                                        <td>
                                            <span className={`badge ${method.isActive ? 'badge-success' : 'badge-danger'}`}>
                                                {method.isActive ? 'مفعّل' : 'مخفي'}
                                            </span>
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleActive(method)}
                                                    className="btn btn-secondary"
                                                    style={{ padding: '6px', minWidth: 'auto' }}
                                                    title={method.isActive ? 'إخفاء' : 'تفعيل'}
                                                >
                                                    {method.isActive ? <EyeOff size={16} /> : <Eye size={16} />}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenEditModal(method)}
                                                    className="btn btn-secondary"
                                                    style={{ padding: '6px', minWidth: 'auto' }}
                                                    title="تعديل"
                                                >
                                                    <Edit size={16} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteTarget(method)}
                                                    className="btn btn-ghost-danger"
                                                    style={{ padding: '6px', minWidth: 'auto' }}
                                                    title="حذف"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {methods.length === 0 && (
                                <tr>
                                    <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                                        لا توجد محافظ أو طرق دفع مضافة حالياً — اضغط «إضافة محفظة / طريقة دفع»
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {showModal && (
                <div className="modal-overlay" style={{ overflowY: 'auto', padding: '20px' }}>
                    <div className="glass-card modal-content" style={{ width: '100%', maxWidth: '560px', maxHeight: '90vh', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <h2 style={{ margin: 0 }}>{editingMethod ? 'تعديل طريقة الدفع / المحفظة' : 'إضافة محفظة أو طريقة دفع جديدة'}</h2>
                            <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary" style={{ padding: '6px' }}>
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                                <div className="input-group">
                                    <label>اسم المحفظة / الطريقة (عربي) *</label>
                                    <input
                                        type="text"
                                        className="input-field"
                                        required
                                        placeholder="مثال: الكريمي / جوالي / ون كاش"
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
                                        placeholder="Kuraimi / Jawali"
                                        value={formData.nameEn}
                                        onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
                                <div className="input-group">
                                    <label>النوع</label>
                                    <select
                                        className="input-field"
                                        value={formData.type}
                                        onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                                    >
                                        <option value="wallet">محفظة إلكترونية</option>
                                        <option value="bank_transfer">حوالة بنكية</option>
                                        <option value="cash_on_delivery">الدفع عند الاستلام</option>
                                    </select>
                                </div>
                                <div className="input-group">
                                    <label>الترتيب</label>
                                    <input
                                        type="number"
                                        className="input-field"
                                        min="0"
                                        value={formData.sortOrder}
                                        onChange={(e) => setFormData({ ...formData, sortOrder: e.target.value })}
                                    />
                                </div>
                                <div className="input-group">
                                    <label>الحالة</label>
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

                            {formData.type !== 'cash_on_delivery' && (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                                    <div className="input-group">
                                        <label>رقم المحفظة / الحساب (اختياري)</label>
                                        <input
                                            type="text"
                                            className="input-field"
                                            dir="ltr"
                                            placeholder="مثال: 777123456"
                                            value={formData.accountNumber}
                                            onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                                        />
                                    </div>
                                    <div className="input-group">
                                        <label>اسم صاحب الحساب (اختياري)</label>
                                        <input
                                            type="text"
                                            className="input-field"
                                            placeholder="مثال: شركة سيلينك للتجارة"
                                            value={formData.accountName}
                                            onChange={(e) => setFormData({ ...formData, accountName: e.target.value })}
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="input-group">
                                <label>تعليمات الدفع للعميل (اختياري)</label>
                                <textarea
                                    className="input-field"
                                    rows="2"
                                    placeholder="مثال: قم بالتحويل ثم أدخل رقم المرجع وأرسل إشعار الحوالة"
                                    value={formData.instructions}
                                    onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                                />
                            </div>

                            <div className="input-group">
                                <label>شعار المحفظة (اختياري — يتحول تلقائياً إلى WebP)</label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                                    <div
                                        style={{
                                            width: '68px',
                                            height: '68px',
                                            borderRadius: '14px',
                                            background: 'var(--surface-alt)',
                                            border: '1px dashed var(--border-strong)',
                                            overflow: 'hidden',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0
                                        }}
                                    >
                                        {formData.logo ? (
                                            <img src={formData.logo} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        ) : (
                                            <ImageIcon size={24} color="var(--text-muted)" />
                                        )}
                                    </div>
                                    <div style={{ flex: 1, minWidth: '200px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        <label
                                            className="btn btn-secondary"
                                            style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                                        >
                                            <Upload size={16} />
                                            {uploadingLogo ? 'جاري المعالجة...' : 'رفع شعار من الجهاز'}
                                            <input
                                                type="file"
                                                accept="image/png,image/jpeg,image/webp,image/gif"
                                                hidden
                                                onChange={handleLogoChange}
                                                disabled={uploadingLogo}
                                            />
                                        </label>
                                        {formData.logo && (
                                            <button
                                                type="button"
                                                className="btn btn-ghost-danger"
                                                style={{ padding: '4px 10px', fontSize: '12px', alignSelf: 'flex-start' }}
                                                onClick={() => setFormData({ ...formData, logo: '' })}
                                            >
                                                إزالة الشعار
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
                                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving || uploadingLogo}>
                                    {saving ? 'جاري الحفظ...' : editingMethod ? 'حفظ التعديلات' : 'إضافة طريقة الدفع'}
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
                title="حذف طريقة الدفع"
                message={`هل أنت متأكد من حذف "${deleteTarget?.nameAr || ''}" نهائياً؟`}
                confirmLabel="حذف"
                cancelLabel="إلغاء"
                variant="danger"
                onConfirm={confirmDelete}
                onCancel={() => setDeleteTarget(null)}
            />
        </div>
    );
};

export default PaymentMethods;
