import React, { useState, useEffect, useCallback } from 'react';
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
import { Download, Printer, Filter, TrendingUp, ShoppingBag, Wallet, Banknote, Store, MapPin } from 'lucide-react';
import api from '../api/axios';
import { exportToCsv } from '../utils/exportCsv';

const formatDateInput = (d) => d.toISOString().slice(0, 10);

const Reports = () => {
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return formatDateInput(d);
  });
  const [toDate, setToDate] = useState(() => formatDateInput(new Date()));
  const [cityId, setCityId] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState({
    cities: [],
    summary: {
      totalOrders: 0,
      deliveredOrders: 0,
      cancelledOrders: 0,
      pendingReceiptsCount: 0,
      grossSales: 0,
      electronicSales: 0,
      codSales: 0,
      verifiedReceiptsSales: 0
    },
    dailySeries: [],
    byCity: [],
    byCategory: [],
    byPaymentMethod: [],
    topStores: [],
    exportRows: []
  });

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/reports/overview', {
        params: {
          from: fromDate,
          to: toDate,
          cityId,
          paymentMethod
        }
      });
      if (res.data?.data) {
        setReport((prev) => ({ ...prev, ...res.data.data }));
      }
    } catch (error) {
      console.error('Error loading report overview:', error);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, cityId, paymentMethod]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const applyPreset = (days) => {
    const end = new Date();
    const start = new Date();
    if (days > 0) {
      start.setDate(end.getDate() - (days - 1));
    }
    setFromDate(formatDateInput(start));
    setToDate(formatDateInput(end));
  };

  const handleExportOrdersCsv = () => {
    exportToCsv(
      `sellink-report-${fromDate}-to-${toDate}`,
      [
        { label: 'رقم الطلب', accessor: 'orderNumber' },
        { label: 'المتجر', accessor: 'storeName' },
        { label: 'المدينة', accessor: 'cityName' },
        { label: 'العميل', accessor: 'customerName' },
        { label: 'وسيلة الدفع', accessor: 'paymentMethod' },
        { label: 'حالة الدفع', accessor: 'paymentStatus' },
        { label: 'حالة الطلب', accessor: 'status' },
        { label: 'الإجمالي (ريال)', accessor: 'totalAmount' },
        { label: 'التاريخ', accessor: (r) => new Date(r.createdAt).toLocaleDateString('ar-YE') }
      ],
      report.exportRows || []
    );
  };

  const handleExportTopStoresCsv = () => {
    exportToCsv(
      `sellink-stores-summary-${fromDate}-to-${toDate}`,
      [
        { label: 'المتجر', accessor: 'storeName' },
        { label: 'عدد الطلبات', accessor: 'ordersCount' },
        { label: 'إجمالي المبيعات (ريال)', accessor: 'revenue' },
        { label: 'العمولة التقديرية (ريال)', accessor: 'commissionEstimated' }
      ],
      report.topStores || []
    );
  };

  const { summary } = report;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: '0 0 4px 0' }}>التقارير والتحليلات المالية</h1>
          <p style={{ margin: 0, fontSize: '14px' }}>تقارير دقيقة حسب النطاق الزمني والمحافظة ووسيلة الدفع</p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => window.print()} className="btn btn-secondary">
            <Printer size={16} />
            طباعة / PDF
          </button>
          <button type="button" onClick={handleExportTopStoresCsv} className="btn btn-secondary">
            <Download size={16} />
            تصدير المتاجر (CSV)
          </button>
          <button type="button" onClick={handleExportOrdersCsv} className="btn btn-primary">
            <Download size={16} />
            تصدير سجل الطلبات (CSV)
          </button>
        </div>
      </div>

      {/* Filters & Presets */}
      <div className="glass-card" style={{ marginBottom: '24px', padding: '18px' }}>
        <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '13px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Filter size={15} />
            فترات سريعة:
          </span>
          <button type="button" className="btn btn-secondary" style={{ padding: '5px 12px', fontSize: '12.5px' }} onClick={() => applyPreset(0)}>
            اليوم
          </button>
          <button type="button" className="btn btn-secondary" style={{ padding: '5px 12px', fontSize: '12.5px' }} onClick={() => applyPreset(7)}>
            آخر 7 أيام
          </button>
          <button type="button" className="btn btn-secondary" style={{ padding: '5px 12px', fontSize: '12.5px' }} onClick={() => applyPreset(30)}>
            آخر 30 يوماً
          </button>
          <button type="button" className="btn btn-secondary" style={{ padding: '5px 12px', fontSize: '12.5px' }} onClick={() => applyPreset(90)}>
            آخر 3 أشهر
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label>من تاريخ</label>
            <input type="date" className="input-field" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label>إلى تاريخ</label>
            <input type="date" className="input-field" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label>المحافظة / المدينة</label>
            <select className="input-field" value={cityId} onChange={(e) => setCityId(e.target.value)}>
              <option value="all">جميع المحافظات</option>
              {(report.cities || []).map((c) => (
                <option key={c.id} value={c.id}>{c.nameAr}</option>
              ))}
            </select>
          </div>
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label>وسيلة الدفع</label>
            <select className="input-field" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="all">جميع وسائل الدفع</option>
              <option value="whatsapp_transfer">تحويل إلكتروني / محافظ</option>
              <option value="cash_on_delivery">الدفع عند الاستلام</option>
            </select>
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div className="glass-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>إجمالي مبيعات الفترة</span>
            <TrendingUp size={18} color="#059669" />
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#059669' }}>{summary.grossSales} ريال</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>من {summary.totalOrders} طلب ({summary.deliveredOrders} مُسلّم)</div>
        </div>

        <div className="glass-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>التحصيل الإلكتروني / المحافظ</span>
            <Wallet size={18} color="#3b82f6" />
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#3b82f6' }}>{summary.electronicSales} ريال</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>المؤكد بإيصال: {summary.verifiedReceiptsSales} ريال</div>
        </div>

        <div className="glass-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>الدفع عند الاستلام (COD)</span>
            <Banknote size={18} color="#8b5cf6" />
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#8b5cf6' }}>{summary.codSales} ريال</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>طلبات ملغاة: {summary.cancelledOrders}</div>
        </div>

        <div className="glass-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>حوالات بانتظار التأكيد</span>
            <ShoppingBag size={18} color="#d97706" />
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#d97706' }}>{summary.pendingReceiptsCount}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>ضمن الفترة المحددة</div>
        </div>
      </div>

      {/* Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        <div className="glass-card" style={{ padding: '20px' }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '16px' }}>منحنى المبيعات اليومية (ريال)</h3>
          <div style={{ height: '270px' }}>
            {loading ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>جاري تحميل الرسم البياني...</div>
            ) : report.dailySeries.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>لا توجد طلبات في هذه الفترة</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={report.dailySeries}>
                  <defs>
                    <linearGradient id="reportSalesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.6} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} />
                  <Tooltip formatter={(val) => [`${val} ريال`, 'المبيعات']} />
                  <Area type="monotone" dataKey="sales" stroke="#059669" strokeWidth={2.5} fill="url(#reportSalesGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="glass-card" style={{ padding: '20px' }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MapPin size={17} color="#3b82f6" />
            توزيع المبيعات حسب المحافظات
          </h3>
          <div style={{ height: '270px' }}>
            {loading ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>جاري تحميل الرسم البياني...</div>
            ) : report.byCity.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>لا توجد بيانات محافظات في هذه الفترة</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.byCity.slice(0, 8)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="cityName" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} />
                  <Tooltip formatter={(val) => [`${val} ريال`, 'المبيعات']} />
                  <Bar dataKey="revenue" fill="#3b82f6" radius={[6, 6, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Payment Methods & Categories Breakdown */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        <div className="glass-card">
          <h3 style={{ margin: '0 0 14px 0', fontSize: '16px' }}>تفصيل وسائل الدفع والمحافظ</h3>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>الوسيلة / المحفظة</th>
                  <th>الطلبات</th>
                  <th>إجمالي القيمة</th>
                </tr>
              </thead>
              <tbody>
                {report.byPaymentMethod.map((pm) => (
                  <tr key={pm.methodName}>
                    <td style={{ fontWeight: 600 }}>{pm.methodName}</td>
                    <td>{pm.ordersCount}</td>
                    <td style={{ fontWeight: 700, color: 'var(--primary-color)' }}>{pm.revenue} ريال</td>
                  </tr>
                ))}
                {report.byPaymentMethod.length === 0 && (
                  <tr>
                    <td colSpan="3" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>لا توجد بيانات</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card">
          <h3 style={{ margin: '0 0 14px 0', fontSize: '16px' }}>المبيعات حسب التصنيف</h3>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>القسم</th>
                  <th>الطلبات</th>
                  <th>الإيرادات</th>
                </tr>
              </thead>
              <tbody>
                {report.byCategory.map((cat) => (
                  <tr key={cat.categoryId}>
                    <td style={{ fontWeight: 600 }}>{cat.categoryName}</td>
                    <td>{cat.ordersCount}</td>
                    <td style={{ fontWeight: 700, color: 'var(--primary-color)' }}>{cat.revenue} ريال</td>
                  </tr>
                ))}
                {report.byCategory.length === 0 && (
                  <tr>
                    <td colSpan="3" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>لا توجد بيانات</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Top Stores in Period */}
      <div className="glass-card">
        <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Store size={17} color="var(--primary-color)" />
          أفضل المتاجر أداءً في الفترة المحددة
        </h3>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>المتجر</th>
                <th>عدد الطلبات</th>
                <th>إجمالي المبيعات</th>
                <th>العمولة التقديرية</th>
              </tr>
            </thead>
            <tbody>
              {report.topStores.map((st) => (
                <tr key={st.storeId}>
                  <td style={{ fontWeight: 700 }}>{st.storeName}</td>
                  <td>{st.ordersCount}</td>
                  <td style={{ fontWeight: 700, color: '#059669' }}>{st.revenue} ريال</td>
                  <td>{st.commissionEstimated} ريال</td>
                </tr>
              ))}
              {report.topStores.length === 0 && (
                <tr>
                  <td colSpan="4" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                    لا توجد طلبات متاجر في الفترة المختارة
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Reports;
