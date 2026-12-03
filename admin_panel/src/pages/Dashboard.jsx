import React, { useState, useEffect } from 'react';
import { Users, ShoppingBag, Store, TrendingUp, Eye } from 'lucide-react';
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
    const [stats, setStats] = useState({
        users: 0,
        stores: 0,
        products: 0,
        orders: 0
    });
    const [weeklyData, setWeeklyData] = useState([]);
    const [topProducts, setTopProducts] = useState([]);
    const [chartMode, setChartMode] = useState('sales'); // 'sales' | 'orders'
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchStats();
    }, []);

    const fetchStats = async () => {
        try {
            const response = await api.get('/admin/dashboard/stats');
            const data = response.data.data;
            if (data) {
                if (data.counts) setStats(data.counts);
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
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginBottom: '32px' }}>
                <StatCard title="إجمالي العملاء والتجار" value={stats.users} icon={Users} color="#059669" subtitle="حسابات مسجلة" />
                <StatCard title="إجمالي الطلبات (Leads)" value={stats.orders} icon={ShoppingBag} color="#3b82f6" subtitle="طلبات واردة" />
                <StatCard title="المتاجر المسجلة" value={stats.stores} icon={Store} color="#8b5cf6" subtitle="متاجر نشطة ومراجعة" />
                <StatCard title="إجمالي المنتجات" value={stats.products} icon={TrendingUp} color="#f59e0b" subtitle="منتجات في الكتالوج" />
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
                                        <img src={product.images[0]} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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
