import React, { useState, useEffect } from 'react';
import {
  Save,
  MessageCircle,
  Globe,
  ShieldAlert,
  Smartphone,
  RefreshCw,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Download,
  Server,
  Database,
  Cpu,
  HardDrive
} from 'lucide-react';
import api from '../api/axios';

const Settings = () => {
  const [settings, setSettings] = useState({
    platformName: 'Sellink',
    supportPhone: '+967 777 000 000',
    supportEmail: 'support@sellink.com',
    whatsappMessage: 'مرحباً، أريد الاستفسار عن هذا المنتج:',
    countryCode: '+967',
    defaultDeliveryFee: 500,
    defaultMinOrderAmount: 0,
    defaultStoreMaxProducts: 100,
    defaultStoreCommissionRate: 0,
    enableRegistration: true,
    allowMerchantRegistration: true,
    enableAddingProducts: true,
    enableOrders: true,
    globalCodEnabled: true,
    autoApproveStores: false,
    maintenanceMode: false,
    maintenanceMessage: 'المنصة قيد التحديث حالياً لتحسين جودة الخدمة، سنعود للعمل خلال دقائق.',
    minCustomerAppVersion: '1.0.0',
    minMerchantAppVersion: '1.0.0',
    forceUpdate: false
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [clearingTarget, setClearingTarget] = useState(null);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [systemHealth, setSystemHealth] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  useEffect(() => {
    fetchSettings();
    fetchSystemHealth();
  }, []);

  const fetchSystemHealth = async () => {
    setLoadingHealth(true);
    try {
      const res = await api.get('/admin/system/health');
      if (res.data?.data) setSystemHealth(res.data.data);
    } catch {
      // Optional health panel
    } finally {
      setLoadingHealth(false);
    }
  };

  const showFeedback = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const fetchSettings = async () => {
    try {
      const response = await api.get('/settings');
      if (response.data.data && Object.keys(response.data.data).length > 0) {
        setSettings((prev) => ({ ...prev, ...response.data.data }));
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSettings((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : type === 'number' ? Number(value) : value
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/settings', settings);
      showFeedback('success', 'تم حفظ جميع إعدادات المنصة والتحكم بنجاح.');
    } catch (error) {
      console.error('Error saving settings:', error);
      showFeedback('error', error.response?.data?.message || 'حدث خطأ أثناء حفظ الإعدادات.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearCache = async (target = 'all') => {
    setClearingCache(true);
    setClearingTarget(target);
    try {
      await api.post('/admin/cache/clear', { target });
      showFeedback('success', `تم تفريغ ذاكرة التخزين المؤقت (${target}) بنجاح.`);
      fetchSystemHealth();
    } catch (error) {
      console.error('Error clearing cache:', error);
      showFeedback('error', 'تعذر تفريغ الكاش حالياً.');
    } finally {
      setClearingCache(false);
      setClearingTarget(null);
    }
  };

  if (loading) return <div style={{ padding: '32px' }}>جاري تحميل إعدادات النظام...</div>;

  const handleExportBackup = async () => {
    setExportingBackup(true);
    try {
      const res = await api.get('/admin/backup/export');
      const payload = res.data?.data || res.data;
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sellink-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showFeedback('success', 'تم تصدير النسخة الاحتياطية (JSON) بنجاح.');
    } catch (error) {
      showFeedback('error', error.response?.data?.message || 'فشل تصدير النسخة الاحتياطية.');
    } finally {
      setExportingBackup(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: '0 0 4px 0' }}>إعدادات النظام والتحكم المركزي</h1>
          <p style={{ margin: 0, fontSize: '14px' }}>تحكم كامل في خصائص المنصة، وضع الصيانة، وإصدارات التطبيقات</p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExportBackup}
            disabled={exportingBackup}
          >
            <Download size={16} />
            {exportingBackup ? 'جاري التصدير...' : 'نسخة احتياطية (JSON)'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => handleClearCache('all')}
            disabled={clearingCache}
          >
            <RefreshCw size={16} />
            {clearingCache && clearingTarget === 'all' ? 'جاري التفريغ...' : 'تفريغ الكاش (Redis)'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving}
          >
            <Save size={16} />
            {saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}
          </button>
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
            border: `1px solid ${feedback.type === 'success' ? 'rgba(5,150,105,0.25)' : 'rgba(220,38,38,0.25)'}`,
            fontWeight: 600,
            fontSize: '14px'
          }}
        >
          {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
        {/* إعدادات الهوية والتواصل */}
        <div className="glass-card">
          <h2 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '17px' }}>
            <Globe size={19} color="var(--primary-color)" />
            الهوية ومعلومات التواصل
          </h2>

          <div className="input-group">
            <label>اسم المنصة</label>
            <input type="text" name="platformName" value={settings.platformName} onChange={handleChange} className="input-field" />
          </div>

          <div className="input-group">
            <label>هاتف الدعم الفني</label>
            <input type="text" name="supportPhone" value={settings.supportPhone} onChange={handleChange} className="input-field" dir="ltr" />
          </div>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label>بريد الدعم الفني</label>
            <input type="email" name="supportEmail" value={settings.supportEmail} onChange={handleChange} className="input-field" dir="ltr" />
          </div>
        </div>

        {/* إعدادات الواتساب والطلبات */}
        <div className="glass-card">
          <h2 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '17px' }}>
            <MessageCircle size={19} color="#25D366" />
            إعدادات الواتساب والطلبات الافتراضية
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className="input-group">
              <label>رمز الدولة الافتراضي</label>
              <input type="text" name="countryCode" value={settings.countryCode} onChange={handleChange} className="input-field" dir="ltr" />
            </div>
            <div className="input-group">
              <label>رسوم التوصيل الافتراضية</label>
              <input type="number" name="defaultDeliveryFee" value={settings.defaultDeliveryFee} onChange={handleChange} className="input-field" />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className="input-group">
              <label>الحد الأدنى الافتراضي للطلب</label>
              <input type="number" name="defaultMinOrderAmount" value={settings.defaultMinOrderAmount} onChange={handleChange} className="input-field" />
            </div>
            <div className="input-group">
              <label>حد المنتجات الافتراضي للمتاجر الجديدة</label>
              <input type="number" name="defaultStoreMaxProducts" value={settings.defaultStoreMaxProducts} onChange={handleChange} className="input-field" />
            </div>
          </div>

          <div className="input-group">
            <label>نسبة العمولة الافتراضية للمتاجر الجديدة (%)</label>
            <input type="number" step="0.5" min="0" max="100" name="defaultStoreCommissionRate" value={settings.defaultStoreCommissionRate} onChange={handleChange} className="input-field" />
          </div>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label>نص رسالة الواتساب الافتراضية</label>
            <textarea name="whatsappMessage" value={settings.whatsappMessage} onChange={handleChange} className="input-field" rows="2" />
          </div>
        </div>

        {/* مفاتيح التشغيل (Feature Flags) */}
        <div className="glass-card">
          <h2 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '17px' }}>
            <Sliders size={19} color="var(--primary-color)" />
            مفاتيح التشغيل الفورية (Feature Flags)
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', padding: '10px 12px', background: 'var(--surface-alt)', borderRadius: '9px' }}>
              <span style={{ fontWeight: 600, fontSize: '14px' }}>السماح بتسجيل مستخدمين جدد</span>
              <input type="checkbox" name="enableRegistration" checked={!!settings.enableRegistration} onChange={handleChange} style={{ width: '18px', height: '18px' }} />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', padding: '10px 12px', background: 'var(--surface-alt)', borderRadius: '9px' }}>
              <span style={{ fontWeight: 600, fontSize: '14px' }}>السماح بتسجيل تجار جدد</span>
              <input type="checkbox" name="allowMerchantRegistration" checked={!!settings.allowMerchantRegistration} onChange={handleChange} style={{ width: '18px', height: '18px' }} />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', padding: '10px 12px', background: 'var(--surface-alt)', borderRadius: '9px' }}>
              <span style={{ fontWeight: 600, fontSize: '14px' }}>تفعيل الدفع عند الاستلام (COD) على مستوى المنصة</span>
              <input type="checkbox" name="globalCodEnabled" checked={!!settings.globalCodEnabled} onChange={handleChange} style={{ width: '18px', height: '18px' }} />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', padding: '10px 12px', background: 'var(--surface-alt)', borderRadius: '9px' }}>
              <span style={{ fontWeight: 600, fontSize: '14px' }}>السماح للتجار بإضافة منتجات</span>
              <input type="checkbox" name="enableAddingProducts" checked={!!settings.enableAddingProducts} onChange={handleChange} style={{ width: '18px', height: '18px' }} />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', padding: '10px 12px', background: 'var(--surface-alt)', borderRadius: '9px' }}>
              <span style={{ fontWeight: 600, fontSize: '14px' }}>تفعيل استقبال الطلبات والتواصل</span>
              <input type="checkbox" name="enableOrders" checked={!!settings.enableOrders} onChange={handleChange} style={{ width: '18px', height: '18px' }} />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', padding: '10px 12px', background: 'var(--surface-alt)', borderRadius: '9px' }}>
              <span style={{ fontWeight: 600, fontSize: '14px' }}>تفعيل المتاجر الجديدة تلقائياً بدون مراجعة</span>
              <input type="checkbox" name="autoApproveStores" checked={!!settings.autoApproveStores} onChange={handleChange} style={{ width: '18px', height: '18px' }} />
            </label>
          </div>
        </div>

        {/* التحكم بنسخ التطبيقات */}
        <div className="glass-card">
          <h2 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '17px' }}>
            <Smartphone size={19} color="var(--primary-color)" />
            إدارة إصدارات التطبيقات (App Versioning)
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className="input-group">
              <label>أقل إصدار لتطبيق العميل</label>
              <input type="text" name="minCustomerAppVersion" value={settings.minCustomerAppVersion} onChange={handleChange} className="input-field" dir="ltr" placeholder="1.0.0" />
            </div>
            <div className="input-group">
              <label>أقل إصدار لتطبيق التاجر</label>
              <input type="text" name="minMerchantAppVersion" value={settings.minMerchantAppVersion} onChange={handleChange} className="input-field" dir="ltr" placeholder="1.0.0" />
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', padding: '12px', background: 'var(--surface-alt)', borderRadius: '9px' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '14px' }}>إجبار التحديث (Force Update)</div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>منع استخدام الإصدارات الأقدم من الرقم المحدد</div>
            </div>
            <input type="checkbox" name="forceUpdate" checked={!!settings.forceUpdate} onChange={handleChange} style={{ width: '18px', height: '18px' }} />
          </label>
        </div>

        {/* وضع الصيانة */}
        <div className="glass-card" style={{ gridColumn: '1 / -1', borderColor: settings.maintenanceMode ? 'var(--danger)' : 'var(--border-color)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '17px', color: settings.maintenanceMode ? 'var(--danger)' : 'var(--text-main)' }}>
              <ShieldAlert size={19} />
              وضع الصيانة الطارئ (Maintenance Mode)
            </h2>

            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '8px 14px', borderRadius: '9px', background: settings.maintenanceMode ? 'var(--danger-soft)' : 'var(--surface-alt)' }}>
              <input type="checkbox" name="maintenanceMode" checked={!!settings.maintenanceMode} onChange={handleChange} style={{ width: '18px', height: '18px' }} />
              <span style={{ fontWeight: 700, fontSize: '14px', color: settings.maintenanceMode ? 'var(--danger)' : 'var(--text-main)' }}>
                {settings.maintenanceMode ? 'وضع الصيانة مفعّل حالياً' : 'تفعيل وضع الصيانة'}
              </span>
            </label>
          </div>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label>الرسالة التي تظهر للمستخدمين أثناء الصيانة</label>
            <textarea
              name="maintenanceMessage"
              value={settings.maintenanceMessage}
              onChange={handleChange}
              className="input-field"
              rows="2"
            />
          </div>
        </div>

        {/* مراقبة صحة الخادم وإدارة الكاش الانتقائي */}
        <div className="glass-card" style={{ gridColumn: '1 / -1' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '17px' }}>
              <Server size={19} color="var(--primary-color)" />
              مراقبة صحة الخادم والكاش (System Health)
            </h2>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={fetchSystemHealth}
              disabled={loadingHealth}
              style={{ padding: '6px 12px', fontSize: '12.5px' }}
            >
              <RefreshCw size={14} />
              {loadingHealth ? 'جاري الفحص...' : 'تحديث الحالة'}
            </button>
          </div>

          {systemHealth ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', marginBottom: '18px' }}>
                <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--surface-alt)', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    <Database size={14} color="#059669" /> قاعدة البيانات ({systemHealth.database?.dialect})
                  </div>
                  <div style={{ fontWeight: 700, color: systemHealth.database?.status === 'connected' ? '#059669' : '#dc2626' }}>
                    {systemHealth.database?.status === 'connected' ? 'متصلة بنجاح' : 'غير متصلة'}
                    {systemHealth.database?.latencyMs != null ? ` (${systemHealth.database.latencyMs}ms)` : ''}
                  </div>
                </div>

                <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--surface-alt)', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    <RefreshCw size={14} color="#3b82f6" /> كاش Redis
                  </div>
                  <div style={{ fontWeight: 700, color: systemHealth.redis?.status === 'connected' ? '#059669' : '#d97706' }}>
                    {systemHealth.redis?.status === 'connected' ? `متصل • ${systemHealth.redis.cachedKeysCount} مفتاح مخزن` : 'غير متصل (وضع مباشر)'}
                  </div>
                </div>

                <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--surface-alt)', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    <Cpu size={14} color="#8b5cf6" /> استهلاك الذاكرة والتشغيل
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
                    {systemHealth.memoryRssMb} MB • تشغيل {Math.floor((systemHealth.uptimeSeconds || 0) / 60)} دقيقة
                  </div>
                </div>

                <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--surface-alt)', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    <HardDrive size={14} color="#059669" /> التخزين والإشعارات الحية
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '13px' }}>
                    {systemHealth.storage?.mode === 'cloudinary_webp' ? 'Cloudinary WebP' : 'تخزين محلي'}
                    {systemHealth.realtime ? ` • ${systemHealth.realtime.socketConnections} متصل حي` : ''}
                  </div>
                  <div style={{ fontSize: '11.5px', color: systemHealth.realtime?.fcmConfigured ? '#059669' : '#d97706' }}>
                    {systemHealth.realtime?.fcmConfigured ? 'FCM Push مفعّل ✓' : 'FCM بانتظار مفتاح Firebase'}
                  </div>
                </div>
              </div>

              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '8px' }}>تفريغ انتقائي للكاش حسب القسم:</div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {[
                    { key: 'categories', label: 'الأقسام' },
                    { key: 'stores', label: 'المتاجر' },
                    { key: 'products', label: 'المنتجات' },
                    { key: 'cities', label: 'المدن' },
                    { key: 'offers', label: 'العروض' },
                    { key: 'ads', label: 'الإعلانات' },
                    { key: 'payments', label: 'وسائل الدفع' }
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      disabled={clearingCache}
                      onClick={() => handleClearCache(item.key)}
                      className="btn btn-secondary"
                      style={{ padding: '6px 12px', fontSize: '12.5px' }}
                    >
                      {clearingCache && clearingTarget === item.key ? 'جاري...' : `مسح كاش ${item.label}`}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>جاري تحميل مؤشرات الخادم...</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
