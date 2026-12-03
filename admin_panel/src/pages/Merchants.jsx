import React, { useState, useEffect, useCallback, useMemo, memo } from 'react';
import {
  Search,
  CheckCircle,
  XCircle,
  Eye,
  Store,
  X,
  Package,
  Star,
  Download,
  Sliders,
  ShieldCheck,
  Percent,
  Layers,
  CheckCircle2,
  AlertCircle,
  Activity,
  Clock
} from 'lucide-react';
import api from '../api/axios';
import Pagination from '../components/Pagination';
import ConfirmModal from '../components/ConfirmModal';
import { exportToCsv } from '../utils/exportCsv';

const DEFAULT_CAPABILITIES_CATALOG = [
  { key: 'canAddProducts', label: 'إضافة وتعديل المنتجات', description: 'السماح للتاجر بإضافة منتجات جديدة وتعديل المخزون' },
  { key: 'canReceiveOrders', label: 'استقبال الطلبات الجديدة', description: 'تفعيل استقبال طلبات العملاء عبر المتجر' },
  { key: 'canCreateCoupons', label: 'إنشاء كوبونات الخصم', description: 'إمكانية إطلاق أكواد خصم ترويجية للعملاء' },
  { key: 'canRunAds', label: 'العروض والإعلانات المروجة', description: 'السماح برفع عروض وبنرات ترويجية داخل التطبيق' },
  { key: 'canAcceptCod', label: 'الدفع عند الاستلام (COD)', description: 'تفعيل خيار الدفع النقدي عند التوصيل لطلبات المتجر' },
  { key: 'canCustomizeTheme', label: 'تخصيص واجهة المتجر', description: 'السماح بتعديل الشعار والغلاف والسياسات' }
];

const DEFAULT_CAPABILITIES = {
  canAddProducts: true,
  canCreateCoupons: true,
  canRunAds: true,
  canAcceptCod: true,
  canReceiveOrders: true,
  canCustomizeTheme: true
};

const getStatusBadge = (status) => {
  switch (status) {
    case 'active':
      return <span className="badge badge-success">نشط ومعتمد</span>;
    case 'pending':
      return <span className="badge badge-warning">قيد المراجعة</span>;
    case 'blocked':
      return <span className="badge badge-danger">محظور</span>;
    case 'closed':
      return <span className="badge badge-danger">مغلق</span>;
    default:
      return <span className="badge badge-warning">{status || 'غير محدد'}</span>;
  }
};

const MerchantRow = memo(({ merchant, store, onOpenControls, onToggleFeatured, onApprove, onReject }) => (
  <tr>
    <td>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            background: store?.isFeatured ? 'var(--primary-soft)' : 'var(--surface-alt)',
            color: store?.isFeatured ? 'var(--primary-color)' : 'var(--text-main)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Store size={18} />
        </div>
        <div>
          <div style={{ fontWeight: 700 }}>{store ? store.nameAr : 'بدون متجر'}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {merchant.fullName} • <span dir="ltr">{merchant.phone}</span>
          </div>
        </div>
      </div>
    </td>
    <td>
      {store ? (
        <div style={{ fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
          <span>الحد الأقصى: <strong>{store.maxProducts ?? 100}</strong> منتج</span>
          <span>العمولة: <strong>{store.commissionRate ?? 0}%</strong></span>
        </div>
      ) : (
        <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>—</span>
      )}
    </td>
    <td>{store ? getStatusBadge(store.status) : <span className="badge badge-danger">لم يكمل التسجيل</span>}</td>
    <td>
      {store && (
        <button
          type="button"
          onClick={() => onToggleFeatured(store)}
          className="btn btn-secondary"
          style={{
            padding: '5px 10px',
            fontSize: '12px',
            background: store.isFeatured ? 'rgba(245, 158, 11, 0.14)' : 'var(--surface-alt)',
            color: store.isFeatured ? '#d97706' : 'var(--text-muted)'
          }}
        >
          <Star size={14} fill={store.isFeatured ? '#d97706' : 'none'} />
          {store.isFeatured ? 'مميز' : 'عادي'}
        </button>
      )}
    </td>
    <td>
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {store && (
          <button
            type="button"
            onClick={() => onOpenControls(store, merchant)}
            className="btn btn-secondary"
            style={{ padding: '6px 10px', fontSize: '12px', gap: '5px' }}
            title="إدارة الصلاحيات والحدود"
          >
            <Sliders size={14} />
            التحكم والصلاحيات
          </button>
        )}
        {store?.status === 'pending' && (
          <>
            <button
              type="button"
              onClick={() => onApprove(store)}
              className="btn btn-primary"
              style={{ padding: '6px 10px', fontSize: '12px' }}
              title="اعتماد"
            >
              <CheckCircle size={15} />
            </button>
            <button
              type="button"
              onClick={() => onReject(store)}
              className="btn btn-ghost-danger"
              style={{ padding: '6px 10px', fontSize: '12px' }}
              title="حظر"
            >
              <XCircle size={15} />
            </button>
          </>
        )}
      </div>
    </td>
  </tr>
));

const Merchants = () => {
  const [merchants, setMerchants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const [selectedStore, setSelectedStore] = useState(null);
  const [selectedOwner, setSelectedOwner] = useState(null);
  const [activeTab, setActiveTab] = useState('controls');
  const [storeProducts, setStoreProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productsLoadedForId, setProductsLoadedForId] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const [plans, setPlans] = useState([]);
  const [capabilitiesCatalog, setCapabilitiesCatalog] = useState(DEFAULT_CAPABILITIES_CATALOG);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [assigningPlan, setAssigningPlan] = useState(false);
  const [savingControls, setSavingControls] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);
  const [viewMode, setViewMode] = useState('stores'); // stores | ledger | health
  const [ledgerData, setLedgerData] = useState({ summary: {}, stores: [] });
  const [loadingLedger, setLoadingLedger] = useState(false);
  const [healthData, setHealthData] = useState([]);
  const [delayedOrders, setDelayedOrders] = useState([]);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [controlsForm, setControlsForm] = useState({
    status: 'active',
    isFeatured: false,
    featuredUntil: '',
    maxProducts: 100,
    commissionRate: 0,
    minOrderAmount: 0,
    deliveryFee: 0,
    adminNotes: '',
    capabilities: { ...DEFAULT_CAPABILITIES }
  });

  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'تأكيد',
    type: 'primary',
    action: null
  });

  // Debounced search (300ms) for light CPU usage
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchMeta = useCallback(async () => {
    try {
      const [plansRes, permsRes] = await Promise.all([
        api.get('/subscriptions/plans'),
        api.get('/admin/permissions')
      ]);
      if (plansRes.data?.data) setPlans(plansRes.data.data);
      if (permsRes.data?.data?.storeCapabilities) {
        setCapabilitiesCatalog(permsRes.data.data.storeCapabilities);
      }
    } catch (error) {
      console.error('Error fetching metadata:', error);
    }
  }, []);

  const fetchMerchants = useCallback(async (page = currentPage) => {
    try {
      setLoading(true);
      const params = { page, limit: 10 };
      if (searchQuery) params.search = searchQuery;
      if (statusFilter !== 'all') params.status = statusFilter;

      const response = await api.get('/admin/merchants', { params });
      const data = response.data?.data;

      if (data && typeof data === 'object' && !Array.isArray(data)) {
        setMerchants(data.items || data.rows || []);
        setTotalPages(data.totalPages || 1);
        setTotalItems(data.totalItems || 0);
        setCurrentPage(data.currentPage || page);
      } else {
        const list = Array.isArray(data) ? data : [];
        setMerchants(list);
        setTotalPages(1);
        setTotalItems(list.length);
      }
    } catch (error) {
      console.error('Error fetching merchants:', error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, searchQuery, statusFilter]);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  useEffect(() => {
    fetchMerchants(currentPage);
  }, [currentPage, fetchMerchants]);

  const rows = useMemo(
    () => merchants.map((m) => ({ merchant: m, store: m.stores?.[0] || null })),
    [merchants]
  );

  const openStoreControlCenter = useCallback((store, owner) => {
    setSelectedStore(store);
    setSelectedOwner(owner);
    setActiveTab('controls');
    setSelectedPlanId('');
    setActionMessage(null);
    setStoreProducts([]);
    setProductsLoadedForId(null);
    setControlsForm({
      status: store.status || 'active',
      isFeatured: !!store.isFeatured,
      featuredUntil: store.featuredUntil ? String(store.featuredUntil).slice(0, 10) : '',
      maxProducts: store.maxProducts ?? 100,
      commissionRate: Number(store.commissionRate ?? 0),
      minOrderAmount: Number(store.minOrderAmount ?? 0),
      deliveryFee: Number(store.deliveryFee ?? 0),
      adminNotes: store.adminNotes || '',
      capabilities: { ...DEFAULT_CAPABILITIES, ...(store.capabilities || {}) }
    });
    setShowModal(true);
  }, []);

  const loadStoreProducts = useCallback(async (storeId) => {
    if (!storeId || productsLoadedForId === storeId) return;
    try {
      setLoadingProducts(true);
      const res = await api.get(`/products/store/${storeId}`);
      setStoreProducts(res.data?.data || []);
      setProductsLoadedForId(storeId);
    } catch (error) {
      console.error('Error fetching store products:', error);
      setStoreProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  }, [productsLoadedForId]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'products' && selectedStore) {
      loadStoreProducts(selectedStore.id);
    }
  };

  const handleSaveControls = async (e) => {
    e.preventDefault();
    if (!selectedStore) return;
    try {
      setSavingControls(true);
      setActionMessage(null);
      const res = await api.put(`/admin/stores/${selectedStore.id}/controls`, controlsForm);
      const updated = res.data?.data;
      if (updated) setSelectedStore(updated);
      setActionMessage({ type: 'success', text: 'تم حفظ صلاحيات وحدود المتجر بنجاح.' });
      fetchMerchants(currentPage);
    } catch (error) {
      setActionMessage({ type: 'error', text: error.response?.data?.message || 'فشل حفظ التعديلات.' });
    } finally {
      setSavingControls(false);
    }
  };

  const handleAssignPlan = async () => {
    if (!selectedPlanId || !selectedStore) return;
    try {
      setAssigningPlan(true);
      setActionMessage(null);
      await api.post('/subscriptions/admin-assign', {
        storeId: selectedStore.id,
        planId: selectedPlanId
      });
      setActionMessage({ type: 'success', text: 'تم تعيين خطة الاشتراك وتفعيلها بنجاح.' });
      setSelectedPlanId('');
      fetchMerchants(currentPage);
    } catch (error) {
      setActionMessage({ type: 'error', text: error.response?.data?.message || 'فشل تعيين الخطة.' });
    } finally {
      setAssigningPlan(false);
    }
  };

  const handleToggleFeatured = useCallback(async (store) => {
    try {
      await api.put(`/admin/stores/${store.id}/featured`);
      fetchMerchants(currentPage);
    } catch (error) {
      console.error('Error toggling featured:', error);
    }
  }, [currentPage, fetchMerchants]);

  const promptApprove = useCallback((store) => {
    setConfirmModal({
      isOpen: true,
      title: 'الموافقة على المتجر',
      message: `هل أنت متأكد من الموافقة على متجر "${store.nameAr}" وتفعيله فوراً؟`,
      confirmText: 'تفعيل المتجر',
      type: 'success',
      action: async () => {
        await api.put(`/admin/stores/${store.id}/approve`);
        fetchMerchants(currentPage);
      }
    });
  }, [currentPage, fetchMerchants]);

  const promptReject = useCallback((store) => {
    setConfirmModal({
      isOpen: true,
      title: 'حظر / رفض المتجر',
      message: `هل أنت متأكد من حظر متجر "${store.nameAr}"؟`,
      confirmText: 'حظر المتجر',
      type: 'danger',
      action: async () => {
        await api.put(`/admin/stores/${store.id}/reject`);
        fetchMerchants(currentPage);
      }
    });
  }, [currentPage, fetchMerchants]);

  const fetchLedger = useCallback(async () => {
    try {
      setLoadingLedger(true);
      const res = await api.get('/admin/ledger');
      if (res.data?.data) {
        setLedgerData(res.data.data);
      }
    } catch (error) {
      console.error('Error fetching financial ledger:', error);
    } finally {
      setLoadingLedger(false);
    }
  }, []);

  const fetchHealthAndDelayed = useCallback(async () => {
    try {
      setLoadingHealth(true);
      const [healthRes, delayedRes] = await Promise.all([
        api.get('/admin/stores/health'),
        api.get('/admin/orders/delayed')
      ]);
      setHealthData(healthRes.data?.data || []);
      setDelayedOrders(delayedRes.data?.data || []);
    } catch (error) {
      console.error('Error fetching store health:', error);
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  const openReadOnlyPreview = useCallback(async (storeId) => {
    try {
      setLoadingPreview(true);
      setPreviewData({ loading: true });
      const res = await api.get(`/admin/stores/${storeId}/preview`);
      setPreviewData(res.data?.data || null);
    } catch (error) {
      console.error('Error previewing store:', error);
      setPreviewData(null);
    } finally {
      setLoadingPreview(false);
    }
  }, []);

  const handleSettleStore = useCallback((item) => {
    if (!item.dueCommission || item.dueCommission <= 0) return;
    setConfirmModal({
      isOpen: true,
      title: 'تسوية عمولة المتجر',
      message: `هل تريد تسجيل استلام تسوية بمبلغ ${item.dueCommission} ريال من متجر "${item.storeName}"؟`,
      confirmText: 'تأكيد التسوية',
      type: 'success',
      action: async () => {
        await api.post(`/admin/stores/${item.storeId}/settle`, {
          amount: item.dueCommission,
          note: 'تسوية كاملة من لوحة الإدارة'
        });
        fetchLedger();
      }
    });
  }, [fetchLedger]);

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 className="page-title">إدارة المتاجر وصلاحياتها</h1>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            تحديد صلاحيات كل متجر، الحد الأقصى للمنتجات، نسبة العمولة، والسجل المالي والتسويات
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn ${viewMode === 'stores' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setViewMode('stores')}
          >
            <Store size={16} /> المتاجر والصلاحيات
          </button>
          <button
            type="button"
            className={`btn ${viewMode === 'ledger' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setViewMode('ledger');
              fetchLedger();
            }}
          >
            <Percent size={16} /> سجل العمولات والتسويات
          </button>
          <button
            type="button"
            className={`btn ${viewMode === 'health' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setViewMode('health');
              fetchHealthAndDelayed();
            }}
          >
            <Activity size={16} /> صحة المتاجر والرادار
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              exportToCsv(
                'merchants_stores.csv',
                [
                  { label: 'اسم المتجر', key: 'storeName' },
                  { label: 'التاجر', key: 'ownerName' },
                  { label: 'الهاتف', key: 'phone' },
                  { label: 'الحالة', key: 'status' },
                  { label: 'حد المنتجات', key: 'maxProducts' },
                  { label: 'العمولة %', key: 'commissionRate' }
                ],
                rows.map(({ merchant, store }) => ({
                  storeName: store?.nameAr || 'بدون متجر',
                  ownerName: merchant.fullName,
                  phone: merchant.phone,
                  status: store?.status || '—',
                  maxProducts: store?.maxProducts ?? 100,
                  commissionRate: store?.commissionRate ?? 0
                }))
              )
            }
          >
            <Download size={16} /> تصدير CSV
          </button>
        </div>
      </div>

      {viewMode === 'health' ? (
        <div>
          {/* Delayed Orders Radar */}
          <div className="glass-card" style={{ padding: '18px', marginBottom: '20px', border: delayedOrders.length > 0 ? '1px solid #f59e0b' : '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={18} color={delayedOrders.length > 0 ? '#d97706' : 'var(--primary-color)'} />
                <strong style={{ fontSize: '15px' }}>رادار الطلبات المتأخرة عن القبول (أكثر من 15 دقيقة)</strong>
              </div>
              <span className={`badge ${delayedOrders.length > 0 ? 'badge-warning' : 'badge-success'}`}>
                {delayedOrders.length} طلب متأخر
              </span>
            </div>
            {delayedOrders.length === 0 ? (
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                جميع الطلبات الحالية تتم معالجتها ضمن الوقت القياسي.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
                {delayedOrders.map((ord) => (
                  <div key={ord.id} style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--surface-alt)', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontWeight: 700, fontSize: '13px' }}>#{ord.orderNumber} — {ord.store?.nameAr || 'متجر'}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
                      العميل: {ord.user?.fullName || '—'} • {ord.totalAmount} ريال
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Store Health SLA Table */}
          <div className="glass-card">
            <div className="table-container" tabIndex="0" role="region" aria-label="مؤشرات جودة وأداء المتاجر">
              <table>
                <thead>
                  <tr>
                    <th>المتجر</th>
                    <th>مؤشر الجودة (SLA)</th>
                    <th>الطلبات المكتملة</th>
                    <th>نسبة الإلغاء</th>
                    <th>متأخر حالياً</th>
                    <th>إجراء</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingHealth ? (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                        جاري تحليل أداء المتاجر...
                      </td>
                    </tr>
                  ) : healthData.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                        لا توجد بيانات متاجر متاحة
                      </td>
                    </tr>
                  ) : (
                    healthData.map((h) => (
                      <tr key={h.storeId}>
                        <td>
                          <div style={{ fontWeight: 700 }}>{h.storeName}</div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{h.ownerName}</div>
                        </td>
                        <td>
                          <span className={`badge ${h.healthStatus === 'excellent' ? 'badge-success' : h.healthStatus === 'warning' ? 'badge-warning' : 'badge-danger'}`}>
                            {h.healthScore}% ({h.healthStatus === 'excellent' ? 'ممتاز' : h.healthStatus === 'warning' ? 'متوسط' : 'حرج'})
                          </span>
                        </td>
                        <td>{h.deliveredOrders} / {h.totalOrders}</td>
                        <td>{h.cancellationRate}%</td>
                        <td>{h.overduePending}</td>
                        <td>
                          <button
                            type="button"
                            onClick={() => openReadOnlyPreview(h.storeId)}
                            className="btn btn-secondary"
                            style={{ padding: '6px 10px', fontSize: '12px', gap: '5px' }}
                          >
                            <Eye size={14} /> معاينة (قراءة فقط)
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : viewMode === 'ledger' ? (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '20px' }}>
            <div className="glass-card" style={{ padding: '16px' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>إجمالي مبيعات المتاجر المكتملة</div>
              <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>{ledgerData.summary?.platformGross ?? 0} ريال</div>
            </div>
            <div className="glass-card" style={{ padding: '16px' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>إجمالي عمولة المنصة</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--primary-color)', marginTop: '4px' }}>{ledgerData.summary?.platformCommission ?? 0} ريال</div>
            </div>
            <div className="glass-card" style={{ padding: '16px' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>العمولات المسددة</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--success)', marginTop: '4px' }}>{ledgerData.summary?.platformSettled ?? 0} ريال</div>
            </div>
            <div className="glass-card" style={{ padding: '16px' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>الرصيد المستحق للتحصيل</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#d97706', marginTop: '4px' }}>{ledgerData.summary?.platformDue ?? 0} ريال</div>
            </div>
          </div>

          <div className="glass-card">
            <div className="table-container" tabIndex="0" role="region" aria-label="سجل العمولات والتسويات">
              <table>
                <thead>
                  <tr>
                    <th>المتجر</th>
                    <th>الطلبات المكتملة</th>
                    <th>إجمالي المبيعات</th>
                    <th>نسبة العمولة</th>
                    <th>إجمالي العمولة</th>
                    <th>المسدد</th>
                    <th>المستحق</th>
                    <th>إجراء</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingLedger ? (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                        جاري تحميل السجل المالي...
                      </td>
                    </tr>
                  ) : (ledgerData.stores || []).length === 0 ? (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                        لا توجد بيانات مالية متاحة
                      </td>
                    </tr>
                  ) : (
                    (ledgerData.stores || []).map((item) => (
                      <tr key={item.storeId}>
                        <td>
                          <div style={{ fontWeight: 700 }}>{item.storeName}</div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.ownerName}</div>
                        </td>
                        <td>{item.deliveredOrdersCount}</td>
                        <td>{item.grossSales} ريال</td>
                        <td>{item.commissionRate}%</td>
                        <td style={{ fontWeight: 700 }}>{item.totalCommission} ريال</td>
                        <td style={{ color: 'var(--success)' }}>{item.settledCommission} ريال</td>
                        <td>
                          <span className={`badge ${item.dueCommission > 0 ? 'badge-warning' : 'badge-success'}`}>
                            {item.dueCommission} ريال
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            disabled={item.dueCommission <= 0}
                            onClick={() => handleSettleStore(item)}
                            className="btn btn-primary"
                            style={{ padding: '6px 12px', fontSize: '12px' }}
                          >
                            تسوية المستحق
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <>

      {/* Filters */}
      <div className="glass-card" style={{ padding: '16px', marginBottom: '20px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: '240px', position: 'relative' }}>
          <Search size={17} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="input-field"
            style={{ paddingRight: '38px', margin: 0 }}
            placeholder="بحث باسم التاجر أو رقم الهاتف أو البريد..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {[
            { id: 'all', label: 'الكل' },
            { id: 'pending', label: 'قيد المراجعة' },
            { id: 'active', label: 'نشط' },
            { id: 'blocked', label: 'محظور' },
            { id: 'closed', label: 'مغلق' }
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setStatusFilter(f.id);
                setCurrentPage(1);
              }}
              className={`btn ${statusFilter === f.id ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '7px 14px', fontSize: '13px' }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="glass-card">
        <div className="table-container" tabIndex="0" role="region" aria-label="قائمة المتاجر">
          <table>
            <thead>
              <tr>
                <th>المتجر والتاجر</th>
                <th>الحدود والعمولة</th>
                <th>الحالة</th>
                <th>التمييز</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    جاري تحميل المتاجر...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    لا توجد متاجر مطابقة
                  </td>
                </tr>
              ) : (
                rows.map(({ merchant, store }) => (
                  <MerchantRow
                    key={merchant.id}
                    merchant={merchant}
                    store={store}
                    onOpenControls={openStoreControlCenter}
                    onToggleFeatured={handleToggleFeatured}
                    onApprove={promptApprove}
                    onReject={promptReject}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          onPageChange={(p) => setCurrentPage(p)}
        />
      </div>
      </>
      )}

      {/* Store Control Center Modal */}
      {showModal && selectedStore && (
        <div className="modal-overlay" style={{ overflowY: 'auto', padding: '24px 16px' }}>
          <div className="glass-card modal-content" style={{ maxWidth: '860px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'var(--primary-soft)', color: 'var(--primary-color)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Store size={22} />
                </div>
                <div>
                  <h2 style={{ margin: 0 }}>{selectedStore.nameAr}</h2>
                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                    المالك: {selectedOwner?.fullName || 'غير معروف'} • <span dir="ltr">{selectedOwner?.phone || ''}</span>
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary" style={{ padding: '6px' }}>
                <X size={20} />
              </button>
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '18px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => handleTabChange('controls')}
                className={`btn ${activeTab === 'controls' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '8px 14px', fontSize: '13px' }}
              >
                <ShieldCheck size={15} /> الصلاحيات والحدود
              </button>
              <button
                type="button"
                onClick={() => handleTabChange('subscription')}
                className={`btn ${activeTab === 'subscription' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '8px 14px', fontSize: '13px' }}
              >
                <Layers size={15} /> خطة الاشتراك والتفاصيل
              </button>
              <button
                type="button"
                onClick={() => handleTabChange('products')}
                className={`btn ${activeTab === 'products' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '8px 14px', fontSize: '13px' }}
              >
                <Package size={15} /> منتجات المتجر
              </button>
            </div>

            {actionMessage && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  marginBottom: '16px',
                  background: actionMessage.type === 'success' ? 'var(--success-soft)' : 'var(--danger-soft)',
                  color: actionMessage.type === 'success' ? 'var(--success)' : 'var(--danger)',
                  fontSize: '13px',
                  fontWeight: 600
                }}
              >
                {actionMessage.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                <span>{actionMessage.text}</span>
              </div>
            )}

            {activeTab === 'controls' && (
              <form onSubmit={handleSaveControls}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '18px' }}>
                  <div className="input-group" style={{ margin: 0 }}>
                    <label>حالة المتجر</label>
                    <select
                      className="input-field"
                      value={controlsForm.status}
                      onChange={(e) => setControlsForm({ ...controlsForm, status: e.target.value })}
                    >
                      <option value="active">نشط ومعتمد</option>
                      <option value="pending">قيد المراجعة</option>
                      <option value="blocked">محظور</option>
                      <option value="closed">مغلق</option>
                    </select>
                  </div>
                  <div className="input-group" style={{ margin: 0 }}>
                    <label>الحد الأقصى للمنتجات</label>
                    <input
                      type="number"
                      min="0"
                      className="input-field"
                      value={controlsForm.maxProducts}
                      onChange={(e) => setControlsForm({ ...controlsForm, maxProducts: e.target.value })}
                    />
                  </div>
                  <div className="input-group" style={{ margin: 0 }}>
                    <label>نسبة عمولة المنصة (%)</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        className="input-field"
                        value={controlsForm.commissionRate}
                        onChange={(e) => setControlsForm({ ...controlsForm, commissionRate: e.target.value })}
                      />
                      <Percent size={14} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    </div>
                  </div>
                  <div className="input-group" style={{ margin: 0 }}>
                    <label>الحد الأدنى للطلب (ريال)</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      className="input-field"
                      value={controlsForm.minOrderAmount}
                      onChange={(e) => setControlsForm({ ...controlsForm, minOrderAmount: e.target.value })}
                    />
                  </div>
                  <div className="input-group" style={{ margin: 0 }}>
                    <label>رسوم التوصيل الافتراضية</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      className="input-field"
                      value={controlsForm.deliveryFee}
                      onChange={(e) => setControlsForm({ ...controlsForm, deliveryFee: e.target.value })}
                    />
                  </div>
                </div>

                {/* Store Capabilities Toggles */}
                <div style={{ marginBottom: '18px' }}>
                  <div style={{ fontWeight: 700, fontSize: '14px', marginBottom: '10px' }}>
                    صلاحيات وقدرات المتجر التفصيلية
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '10px' }}>
                    {capabilitiesCatalog.map((cap) => {
                      const checked = !!controlsForm.capabilities[cap.key];
                      return (
                        <label
                          key={cap.key}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '10px',
                            padding: '12px',
                            borderRadius: '10px',
                            background: 'var(--surface-alt)',
                            border: `1px solid ${checked ? 'var(--primary-color)' : 'var(--border-color)'}`,
                            cursor: 'pointer'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setControlsForm((prev) => ({
                                ...prev,
                                capabilities: { ...prev.capabilities, [cap.key]: e.target.checked }
                              }))
                            }
                            style={{ width: '17px', height: '17px', marginTop: '2px', accentColor: '#059669' }}
                          />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '13px' }}>{cap.label}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{cap.description}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '16px', alignItems: 'end' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '13px', paddingBottom: '8px' }}>
                    <input
                      type="checkbox"
                      checked={controlsForm.isFeatured}
                      onChange={(e) => setControlsForm({ ...controlsForm, isFeatured: e.target.checked })}
                      style={{ width: '16px', height: '16px', accentColor: '#059669' }}
                    />
                    تمييز المتجر في الصفحة الرئيسية (Featured)
                  </label>
                  <div className="input-group" style={{ margin: 0 }}>
                    <label>تاريخ انتهاء التمييز التلقائي (اختياري)</label>
                    <input
                      type="date"
                      className="input-field"
                      value={controlsForm.featuredUntil}
                      onChange={(e) => setControlsForm({ ...controlsForm, featuredUntil: e.target.value })}
                    />
                  </div>
                </div>

                <div className="input-group" style={{ marginBottom: '18px' }}>
                  <label>ملاحظات إدارية داخلية (لا تظهر للعملاء)</label>
                  <textarea
                    rows="2"
                    className="input-field"
                    placeholder="أضف أي ملاحظات حول تقييم المتجر أو سبب تحديد الصلاحيات..."
                    value={controlsForm.adminNotes}
                    onChange={(e) => setControlsForm({ ...controlsForm, adminNotes: e.target.value })}
                  />
                </div>

                <div style={{ display: 'flex', gap: '12px' }}>
                  <button type="submit" disabled={savingControls} className="btn btn-primary" style={{ flex: 1 }}>
                    {savingControls ? 'جاري الحفظ...' : 'حفظ صلاحيات وضوابط المتجر'}
                  </button>
                  <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary" style={{ flex: 1 }}>
                    إغلاق
                  </button>
                </div>
              </form>
            )}

            {activeTab === 'subscription' && (
              <div>
                <div style={{ padding: '16px', background: 'var(--surface-alt)', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '18px' }}>
                  <h3 style={{ fontSize: '15px', margin: '0 0 12px' }}>ترقية / تعيين خطة اشتراك</h3>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <select
                      className="input-field"
                      style={{ flex: 1, minWidth: '220px', margin: 0 }}
                      value={selectedPlanId}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                    >
                      <option value="">-- اختر الخطة --</option>
                      {plans.map((plan) => (
                        <option key={plan.id} value={plan.id}>
                          {plan.nameAr} ({plan.price} ريال)
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleAssignPlan}
                      disabled={assigningPlan || !selectedPlanId}
                    >
                      {assigningPlan ? 'جاري التعيين...' : 'تعيين الخطة'}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                  <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>الاسم بالإنجليزية</div>
                    <div style={{ fontWeight: 700, marginTop: '4px' }}>{selectedStore.nameEn || '—'}</div>
                  </div>
                  <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>رقم الواتساب</div>
                    <div style={{ fontWeight: 700, marginTop: '4px' }} dir="ltr">{selectedStore.whatsappNumber || '—'}</div>
                  </div>
                  <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>التقييم العام</div>
                    <div style={{ fontWeight: 700, marginTop: '4px' }}>{selectedStore.rating ?? '5.00'} ★</div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'products' && (
              <div>
                {loadingProducts ? (
                  <div style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>جاري تحميل المنتجات...</div>
                ) : storeProducts.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)', background: 'var(--surface-alt)', borderRadius: '10px' }}>
                    لا توجد منتجات مضافة في هذا المتجر حالياً.
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '12px' }}>
                    {storeProducts.map((product) => (
                      <div key={product.id} style={{ border: '1px solid var(--border-color)', borderRadius: '10px', padding: '10px', background: 'var(--surface-alt)' }}>
                        <div style={{ width: '100%', height: '100px', borderRadius: '8px', background: '#e2e8f0', marginBottom: '8px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {product.images?.length > 0 ? (
                            <img src={product.images[0]} alt={product.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <Package size={26} color="#94a3b8" />
                          )}
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{product.name}</div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontSize: '12px' }}>
                          <span style={{ color: 'var(--primary-color)', fontWeight: 700 }}>{product.price} ريال</span>
                          <span style={{ color: 'var(--text-muted)' }}>المخزون: {product.stock}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        type={confirmModal.type}
        onConfirm={async () => {
          if (confirmModal.action) await confirmModal.action();
          setConfirmModal({ ...confirmModal, isOpen: false });
        }}
        onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
      />

      {/* Read-Only Store Preview Modal */}
      {previewData && (
        <div className="modal-overlay" style={{ overflowY: 'auto', padding: '24px 16px' }}>
          <div className="glass-card modal-content" style={{ maxWidth: '720px', width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ margin: 0 }}>
                {previewData.loading ? 'جاري تحميل المعاينة...' : `معاينة المتجر (قراءة فقط): ${previewData.store?.nameAr || ''}`}
              </h2>
              <button type="button" onClick={() => setPreviewData(null)} className="btn btn-secondary" style={{ padding: '6px' }}>
                <X size={20} />
              </button>
            </div>
            {loadingPreview || previewData.loading ? (
              <div style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>جاري جلب بيانات المتجر...</div>
            ) : (
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                  <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--surface-alt)', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>إجمالي المنتجات</div>
                    <div style={{ fontSize: '18px', fontWeight: 800 }}>{previewData.stats?.productsCount ?? 0}</div>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--surface-alt)', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>قارب على النفاد (≤ 5)</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#d97706' }}>{previewData.stats?.lowStockCount ?? 0}</div>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--surface-alt)', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>أحدث الطلبات</div>
                    <div style={{ fontSize: '18px', fontWeight: 800 }}>{previewData.stats?.recentOrdersCount ?? 0}</div>
                  </div>
                </div>
                <strong style={{ fontSize: '13px', display: 'block', marginBottom: '8px' }}>أحدث الطلبات في المتجر</strong>
                {(previewData.recentOrders || []).length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '12px' }}>لا توجد طلبات مسجلة.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {previewData.recentOrders.map((o) => (
                      <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', borderRadius: '8px', background: 'var(--surface-alt)', fontSize: '13px' }}>
                        <span>#{o.orderNumber}</span>
                        <span>{o.totalAmount} ريال</span>
                        <span className="badge badge-info">{o.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Merchants;
