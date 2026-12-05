import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, ShoppingBag, Store, TrendingUp, Eye, Receipt, Clock, CalendarCheck, AlertTriangle } from 'lucide-react';
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    BarChart,
    Bar
} from 'recharts';
import api from '../api/axios';
import { resolveMediaUrl } from '../utils/imageUpload';
import { getAdminSocket } from '../utils/realtime';

const StatCard = ({ title, value, icon: Icon, color, subtitle }) => (
    <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
        <div style={{
            backgroundColor: `${color}18`,
            color: color,
            padding: '16px',
            borderRadius: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: `0 4px 12px ${color}25`
        }}>
            <Icon size={30} />
        </div>
        <div style={{ flex: 1 }}>
            <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '4px', fontWeight: 500 }}>{title}</p>
            <h3 style={{ margin: 0, fontSize: '24px', fontWeight: 800 }}>{value}</h3>
            {subtitle && <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{subtitle}</span>}
        </div>
    </div>
);

const Dashboard = () => {
    const navigate = useNavigate();
    const [stats, setStats] = useState({
        users: 0,
        stores: 0,
        products: 0,
        orders: 0
    });
    const [todayStats, setTodayStats] = useState({
        todayOrders: 0,
        todayRevenue: 0,
        pendingReceiptsCount: 0,
        pendingStoresCount: 0,
        delayedOrdersCount: 0,
        expiringSubscriptionsCount: 0
    });
    const [weeklyData, setWeeklyData] = useState([]);
    const [topProducts, setTopProducts] = useState([]);
    const [chartMode, setChartMode] = useState('sales'); // 'sales' | 'orders'
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchStats();
        const socket = getAdminSocket();
        if (!socket) return undefined;

        const onRefresh = () => fetchStats();
        socket.on('order:created', onRefresh);
        socket.on('order:status_updated', onRefresh);
        socket.on('order:payment_updated', onRefresh);

        return () => {
            socket.off('order:created', onRefresh);
            socket.off('order:status_updated', onRefresh);
            socket.off('order:payment_updated', onRefresh);
        };
    }, []);

    const fetchStats = async () => {
        try {
            const response = await api.get('/admin/dashboard/stats');
            const data = response.data.data;
            if (data) {
                if (data.counts) setStats(data.counts);
                if (data.todayStats) setTodayStats((prev) => ({ ...prev, ...data.todayStats }));
                if (data.topProducts) setTopProducts(data.topProducts);
                if (data.weeklyData && data.weeklyData.length > 0) {
                    setWeeklyData(data.weeklyData);
                } else {
                    // Fallback sample data if no orders yet
                    setWeeklyData([
                        { name: 'السبت', sales: 0, orders: 0 },
                        { name: 'الأحد', sales: 0, orders: 0 },
                        { name: 'الإثنين', sales: 0, orders: 0 },
                        { name: 'الثلاثاء', sales: 0, orders: 0 },
                        { name: 'الأربعاء', sales: 0, orders: 0 },
                        { name: 'الخميس', sales: 0, orders: 0 },
                        { name: 'الجمعة', sales: 0, orders: 0 },
                    ]);
                }
            }
        } catch (error) {
            console.error('Error fetching stats:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <div style={{ padding: '32px' }}>جاري التحميل...</div>;

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                <div>
                    <h1 style={{ margin: '0 0 6px 0' }}>لوحة القيادة والمؤشرات</h1>
                    <p style={{ margin: 0, fontSize: '14px' }}>متابعة حية لأداء المنصة والمتاجر والطلبات</p>
                </div>
            </div>

            {/* Quick Metrics */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '20px' }}>
                <StatCard title="إجمالي العملاء والتجار" value={stats.users} icon={Users} color="#059669" subtitle="حسابات مسجلة" />
                <StatCard title="إجمالي الطلبات (Leads)" value={stats.orders} icon={ShoppingBag} color="#3b82f6" subtitle="طلبات واردة" />
                <StatCard title="المتاجر المسجلة" value={stats.stores} icon={Store} color="#8b5cf6" subtitle="متاجر نشطة ومراجعة" />
                <StatCard title="إجمالي المنتجات" value={stats.products} icon={TrendingUp} color="#f59e0b" subtitle="منتجات في الكتالوج" />
            </div>

            {/* Live Today Operational Strip */}
            <div className="glass-card" style={{ padding: '18px 20px', marginBottom: '28px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                    <h3 style={{ margin: 0, fontSize: '15.5px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <CalendarCheck size={18} color="var(--primary-color)" />
                        مؤشرات اليوم المباشرة والمهام العاجلة
                    </h3>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>تحديث فوري لعمليات اليوم</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '12px' }}>
                    <button type="button" onClick={() => navigate('/orders')} style={{ textAlign: 'right', padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--surface-alt)', cursor: 'pointer', color: 'inherit' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>طلبات اليوم</div>
                        <div style={{ fontSize: '20px', fontWeight: 800, color: '#3b82f6' }}>{todayStats.todayOrders}</div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>إيراد اليوم: {todayStats.todayRevenue} ريال</div>
                    </button>

                    <button type="button" onClick={() => navigate('/orders?paymentStatus=pending_verification')} style={{ textAlign: 'right', padding: '12px 14px', borderRadius: '10px', border: todayStats.pendingReceiptsCount > 0 ? '1px solid #f59e0b' : '1px solid var(--border-color)', background: todayStats.pendingReceiptsCount > 0 ? 'rgba(245, 158, 11, 0.08)' : 'var(--surface-alt)', cursor: 'pointer', color: 'inherit' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '4px' }}>
                            <Receipt size={14} color="#d97706" /> حوالات بانتظار المراجعة
                        </div>
                        <div style={{ fontSize: '20px', fontWeight: 800, color: todayStats.pendingReceiptsCount > 0 ? '#d97706' : 'var(--text-main)' }}>
                            {todayStats.pendingReceiptsCount}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#d97706', fontWeight: 600 }}>اضغط لفتح طابور الحوالات ←</div>
                    </button>

                    <button type="button" onClick={() => navigate('/merchants')} style={{ textAlign: 'right', padding: '12px 14px', borderRadius: '10px', border: todayStats.delayedOrdersCount > 0 ? '1px solid #ef4444' : '1px solid var(--border-color)', background: todayStats.delayedOrdersCount > 0 ? 'rgba(239, 68, 68, 0.08)' : 'var(--surface-alt)', cursor: 'pointer', color: 'inherit' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '4px' }}>
                            <Clock size={14} color="#dc2626" /> طلبات متأخرة (+15 دقيقة)
                        </div>
                        <div style={{ fontSize: '20px', fontWeight: 800, color: todayStats.delayedOrdersCount > 0 ? '#dc2626' : 'var(--text-main)' }}>
                            {todayStats.delayedOrdersCount}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>متاجر بانتظار الاعتماد: {todayStats.pendingStoresCount}</div>
                    </button>

                    <button type="button" onClick={() => navigate('/subscriptions')} style={{ textAlign: 'right', padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--surface-alt)', cursor: 'pointer', color: 'inherit' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '4px' }}>
                            <AlertTriangle size={14} color="#8b5cf6" /> اشتراكات تنتهي قريباً
                        </div>
                        <div style={{ fontSize: '20px', fontWeight: 800, color: '#8b5cf6' }}>{todayStats.expiringSubscriptionsCount}</div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>خلال الـ 7 أيام القادمة</div>
                    </button>
                </div>
            </div>

            {/* Main Interactive Chart */}
            <div className="glass-card" style={{ marginBottom: '32px', padding: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                        <h3 style={{ margin: '0 0 4px 0', fontSize: '18px' }}>
                            {chartMode === 'sales' ? 'إجمالي المبيعات الأسبوعية (ريال)' : 'عدد الطلبات الأسبوعية'}
                        </h3>
                        <p style={{ margin: 0, fontSize: '13px' }}>حركة النشاط خلال آخر 7 أيام</p>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', background: 'var(--bg-color)', padding: '4px', borderRadius: '10px' }}>
                        <button
                            type="button"
                            onClick={() => setChartMode('sales')}
                            style={{
                                padding: '6px 16px',
                                borderRadius: '8px',
                                border: 'none',
                                background: chartMode === 'sales' ? 'var(--primary-color)' : 'transparent',
                                color: chartMode === 'sales' ? '#fff' : 'var(--text-muted)',
                                fontWeight: 600,
                                fontSize: '13px',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                        >
                            قيمة المبيعات
                        </button>
                        <button
                            type="button"
                            onClick={() => setChartMode('orders')}
                            style={{
                                padding: '6px 16px',
                                borderRadius: '8px',
                                border: 'none',
                                background: chartMode === 'orders' ? '#3b82f6' : 'transparent',
                                color: chartMode === 'orders' ? '#fff' : 'var(--text-muted)',
                                fontWeight: 600,
                                fontSize: '13px',
                                cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                        >
                            عدد الطلبات
                        </button>
                    </div>
                </div>

                <div style={{ height: '340px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                        {chartMode === 'sales' ? (
                            <AreaChart data={weeklyData} margin={{ top: 10, right: 30, left: 10, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#00BFA5" stopOpacity={0.7} />
                                        <stop offset="95%" stopColor="#00BFA5" stopOpacity={0.05} />
                                    </linearGradient>
                                </defs>
                                <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={12} tickLine={false} />
                                <YAxis stroke="var(--text-muted)" fontSize={12} tickLine={false} />
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                                <Tooltip
                                    formatter={(value) => [`${value} ريال`, 'المبيعات']}
                                    contentStyle={{ borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,0.12)', border: 'none', textAlign: 'right' }}
                                />
                                <Area type="monotone" dataKey="sales" stroke="#00BFA5" strokeWidth={3} fillOpacity={1} fill="url(#colorSales)" />
                            </AreaChart>
                        ) : (
                            <BarChart data={weeklyData} margin={{ top: 10, right: 30, left: 10, bottom: 0 }}>
                                <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={12} tickLine={false} />
                                <YAxis stroke="var(--text-muted)" fontSize={12} tickLine={false} />
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                                <Tooltip
                                    formatter={(value) => [`${value} طلب`, 'الطلبات']}
                                    contentStyle={{ borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,0.12)', border: 'none', textAlign: 'right' }}
                                />
                                <Bar dataKey="orders" fill="#3b82f6" radius={[6, 6, 0, 0]} maxBarSize={48} />
                            </BarChart>
                        )}
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Top Products Section */}
            {topProducts && topProducts.length > 0 && (
                <div className="glass-card" style={{ padding: '24px' }}>
                    <h3 style={{ margin: '0 0 20px 0', fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Eye size={20} color="var(--primary-color)" />
                        أكثر المنتجات مشاهدة في المنصة
                    </h3>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '16px' }}>
                        {topProducts.map((product) => (
                            <div
                                key={product.id}
                                style={{
                                    border: '1px solid rgba(0,0,0,0.06)',
                                    borderRadius: '12px',
                                    padding: '14px',
                                    background: '#ffffff',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '14px'
                                }}
                            >
                                <div style={{
                                    width: '52px',
                                    height: '52px',
                                    borderRadius: '10px',
                                    background: 'var(--bg-color)',
                                    overflow: 'hidden',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0
                                }}>
                                    {product.images && product.images.length > 0 ? (
                                        <img src={resolveMediaUrl(product.images[0])} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    ) : (
                                        <TrendingUp size={24} color="var(--text-muted)" />
                                    )}
                                </div>
                                <div style={{ overflow: 'hidden' }}>
                                    <h4 style={{ margin: '0 0 4px 0', fontSize: '14px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        {product.name}
                                    </h4>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px' }}>
                                        <span style={{ fontWeight: 700, color: 'var(--primary-color)' }}>{product.price} ريال</span>
                                        <span style={{ color: 'var(--text-muted)' }}>👁️ {product.viewsCount || 0}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default Dashboard;
