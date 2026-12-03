import React, { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { Download, Store, TrendingUp, ShoppingBag, Eye } from 'lucide-react';
import api from '../api/axios';
import { exportToCsv } from '../utils/exportCsv';

const Reports = () => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ counts: {}, weeklyData: [], topProducts: [] });
  const [stores, setStores] = useState([]);
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    fetchReportData();
  }, []);

  const fetchReportData = async () => {
    try {
      const [statsRes, storesRes, ordersRes] = await Promise.all([
        api.get('/admin/dashboard/stats'),
        api.get('/admin/stores'),
        api.get('/admin/orders')
      ]);

      if (statsRes.data?.data) setStats(statsRes.data.data);
      if (storesRes.data?.data) setStores(Array.isArray(storesRes.data.data) ? storesRes.data.data : storesRes.data.data.items || []);
      if (ordersRes.data?.data) setOrders(Array.isArray(ordersRes.data.data) ? ordersRes.data.data : ordersRes.data.data.items || []);
    } catch (error) {
      console.error('Error loading report data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Compute top stores by order count and total revenue
  const storePerformance = React.useMemo(() => {
    const map = {};
    orders.forEach((order) => {
      const storeId = order.storeId || order.store?.id;
      const storeName = order.store?.nameAr || `متجر #${storeId || '-'}`;
      if (!storeId) return;
      if (!map[storeId]) {
        map[storeId] = { id: storeId, name: storeName, ordersCount: 0, totalRevenue: 0 };
      }
      map[storeId].ordersCount += 1;
      map[storeId].totalRevenue += parseFloat(order.totalAmount || 0);
    });
    return Object.values(map)
      .sort((a, b) => b.ordersCount - a.ordersCount)
      .slice(0, 6);
  }, [orders]);

  const handleExportOrders = () => {
    exportToCsv(
      'sellink-orders-report',
      [
        { label: 'رقم الطلب', accessor: 'orderNumber' },
        { label: 'المتجر', accessor: (r) => r.store?.nameAr || '-' },
        { label: 'العميل', accessor: (r) => r.user?.fullName || '-' },
        { label: 'الإجمالي', accessor: 'totalAmount' },
        { label: 'الحالة', accessor: 'status' },
        { label: 'التاريخ', accessor: (r) => new Date(r.createdAt || r.created_at).toLocaleDateString('ar-YE') }
      ],
      orders
    );
  };

  const handleExportStores = () => {
    exportToCsv(
      'sellink-stores-report',
      [
        { label: 'اسم المتجر', accessor: 'nameAr' },
        { label: 'الرابط المخصص', accessor: 'slug' },
        { label: 'رقم الواتساب', accessor: 'whatsappNumber' },
        { label: 'الحالة', accessor: 'status' },
        { label: 'الحد الأدنى للطلب', accessor: 'minOrderAmount' },
        { label: 'رسوم التوصيل', accessor: 'deliveryFee' }
      ],
      stores
    );
  };

  if (loading) return <div style={{ padding: '32px' }}>جاري تحميل التقارير الحية...</div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: '0 0 4px 0' }}>التقارير والإحصائيات المتقدمة</h1>
          <p style={{ margin: 0, fontSize: '14px' }}>بيانات حية للمبيعات، أداء المتاجر، وتصدير التقارير بصيغة CSV</p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={handleExportStores} disabled={stores.length === 0}>
            <Download size={16} />
            تصدير المتاجر (CSV)
          </button>
          <button type="button" className="btn btn-primary" onClick={handleExportOrders} disabled={orders.length === 0}>
            <Download size={16} />
            تصدير الطلبات (CSV)
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '18px' }}>
          <div style={{ padding: '12px', borderRadius: '12px', background: 'var(--primary-soft)', color: 'var(--primary-color)' }}>
            <ShoppingBag size={22} />
          </div>
          <div>
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>إجمالي الطلبات المسجلة</div>
            <div style={{ fontSize: '22px', fontWeight: 700 }}>{orders.length}</div>
          </div>
        </div>

        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '18px' }}>
          <div style={{ padding: '12px', borderRadius: '12px', background: 'var(--success-soft)', color: 'var(--success)' }}>
            <TrendingUp size={22} />
          </div>
          <div>
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>حجم المبيعات الإجمالي</div>
            <div style={{ fontSize: '22px', fontWeight: 700 }}>
              {Math.round(orders.reduce((acc, o) => acc + parseFloat(o.totalAmount || 0), 0)).toLocaleString()} ر.ي
            </div>
          </div>
        </div>

        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '18px' }}>
          <div style={{ padding: '12px', borderRadius: '12px', background: 'var(--warning-soft)', color: 'var(--warning)' }}>
            <Store size={22} />
          </div>
          <div>
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>المتاجر النشطة</div>
            <div style={{ fontSize: '22px', fontWeight: 700 }}>
              {stores.filter((s) => s.status === 'active').length} / {stores.length}
            </div>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        <div className="glass-card" style={{ height: '360px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ marginBottom: '16px', fontSize: '16px' }}>إيرادات آخر 7 أيام (ر.ي)</h3>
          <div style={{ flex: 1, minHeight: 0 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.weeklyData || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={12} />
                <YAxis stroke="var(--text-muted)" fontSize={12} />
                <Tooltip />
                <Area type="monotone" dataKey="sales" name="المبيعات" stroke="var(--primary-color)" fill="var(--primary-soft)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card" style={{ height: '360px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ marginBottom: '16px', fontSize: '16px' }}>المنتجات الأكثر مشاهدة</h3>
          <div style={{ flex: 1, minHeight: 0 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.topProducts || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={12} />
                <YAxis stroke="var(--text-muted)" fontSize={12} />
                <Tooltip />
                <Bar dataKey="viewsCount" name="المشاهدات" fill="var(--primary-color)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Stores Table */}
      <div className="glass-card">
        <h3 style={{ marginBottom: '16px', fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Eye size={18} color="var(--primary-color)" />
          أفضل المتاجر أداءً حسب الطلبات
        </h3>

        {storePerformance.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px' }}>
            لا توجد طلبات كافية لعرض ترتيب المتاجر بعد.
          </div>
        ) : (
          <div className="table-container" tabIndex="0" role="region" aria-label="أفضل المتاجر أداءً">
            <table>
              <thead>
                <tr>
                  <th>المتجر</th>
                  <th>عدد الطلبات</th>
                  <th>إجمالي المبيعات</th>
                </tr>
              </thead>
              <tbody>
                {storePerformance.map((st) => (
                  <tr key={st.id}>
                    <td style={{ fontWeight: 600 }}>{st.name}</td>
                    <td>{st.ordersCount} طلب</td>
                    <td style={{ color: 'var(--primary-color)', fontWeight: 700 }}>{Math.round(st.totalRevenue).toLocaleString()} ر.ي</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Reports;
