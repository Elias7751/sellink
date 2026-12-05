import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import {
    LayoutDashboard,
    Store,
    Users,
    Settings,
    LogOut,
    CreditCard,
    ShoppingBag,
    Package,
    Bell,
    Shield,
    FileText,
    Activity,
    Star,
    Image,
    ListTree,
    MapPin,
    MessageSquare,
    StarHalf,
    Tag,
    Sun,
    Moon,
    X,
    Search,
    Wallet
} from 'lucide-react';
import ConfirmDialog from './ConfirmDialog';
import { getAdminSocket, disconnectAdminSocket } from '../utils/realtime';

const Sidebar = ({ onLogout, theme, toggleTheme, isOpen, onClose, onOpenQuickSearch, hasPermission = () => true }) => {
    const [showLogoutDialog, setShowLogoutDialog] = useState(false);
    const [alerts, setAlerts] = useState({ totalAlerts: 0, items: [] });
    const [alertsOpen, setAlertsOpen] = useState(false);
    const [liveToast, setLiveToast] = useState(null);
    const navigate = useNavigate();

    const fetchAlerts = useCallback(async () => {
        if (!hasPermission('dashboard.view')) return;
        try {
            const res = await api.get('/admin/alerts');
            if (res.data?.data) setAlerts(res.data.data);
        } catch {
            // Silent fail for optional alerts
        }
    }, [hasPermission]);

    useEffect(() => {
        fetchAlerts();
        const socket = getAdminSocket();
        if (!socket) return undefined;

        let toastTimer;
        const pushLiveToast = (title, route) => {
            setLiveToast({ title, route });
            clearTimeout(toastTimer);
            toastTimer = setTimeout(() => setLiveToast(null), 6000);
            fetchAlerts();
        };

        const onNewOrder = (payload) => {
            pushLiveToast(`طلب جديد #${payload?.orderNumber || ''}`, '/orders');
        };
        const onPaymentUpdate = (payload) => {
            pushLiveToast(`تحديث إيصال دفع #${payload?.orderNumber || ''}`, '/orders?paymentStatus=pending_verification');
        };
        const onNotification = (payload) => {
            pushLiveToast(payload?.title || 'تنبيه جديد', '/orders');
        };

        socket.on('order:created', onNewOrder);
        socket.on('order:payment_updated', onPaymentUpdate);
        socket.on('notification:new', onNotification);

        return () => {
            clearTimeout(toastTimer);
            socket.off('order:created', onNewOrder);
            socket.off('order:payment_updated', onPaymentUpdate);
            socket.off('notification:new', onNotification);
        };
    }, [fetchAlerts]);

    const linkClass = ({ isActive }) => (isActive ? 'nav-link active' : 'nav-link');
    const can = (perm) => !perm || hasPermission(perm);

    return (
        <>
            <div className={`sidebar-backdrop ${isOpen ? 'open' : ''}`} onClick={onClose} />
            <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
                <div className="sidebar-brand">
                    <div className="brand-mark-wrap">
                        <span className="brand-mark">S</span>
                        <div>
                            <div style={{ fontWeight: 700, fontSize: '16px', color: 'var(--text-main)' }}>Sellink</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>الإدارة المركزية</div>
                        </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', position: 'relative' }}>
                        <button
                            type="button"
                            onClick={() => {
                                setAlertsOpen((v) => !v);
                                fetchAlerts();
                            }}
                            className="btn btn-secondary"
                            style={{ padding: '7px', borderRadius: '8px', position: 'relative' }}
                            title="تنبيهات الإدارة المباشرة"
                            aria-label="تنبيهات الإدارة"
                        >
                            <Bell size={16} />
                            {alerts.totalAlerts > 0 && (
                                <span style={{
                                    position: 'absolute',
                                    top: '-4px',
                                    left: '-4px',
                                    background: '#dc2626',
                                    color: '#fff',
                                    borderRadius: '999px',
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    padding: '1px 5px',
                                    lineHeight: 1.3
                                }}>
                                    {alerts.totalAlerts}
                                </span>
                            )}
                        </button>
                        {alertsOpen && (
                            <div style={{
                                position: 'absolute',
                                top: '38px',
                                left: 0,
                                width: '240px',
                                background: 'var(--surface-color)',
                                border: '1px solid var(--border-color)',
                                borderRadius: '12px',
                                padding: '10px',
                                boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                                zIndex: 100
                            }}>
                                <div style={{ fontWeight: 700, fontSize: '12.5px', marginBottom: '8px' }}>التنبيهات المباشرة</div>
                                {alerts.items.length === 0 ? (
                                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>لا توجد تنبيهات عاجلة حالياً</div>
                                ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        {alerts.items.map((item) => (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => {
                                                    setAlertsOpen(false);
                                                    navigate(item.route);
                                                }}
                                                style={{
                                                    textAlign: 'right',
                                                    padding: '8px',
                                                    borderRadius: '8px',
                                                    border: '1px solid var(--border-color)',
                                                    background: 'var(--surface-alt)',
                                                    color: 'var(--text-main)',
                                                    fontSize: '12px',
                                                    fontWeight: 600,
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                {item.title}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={toggleTheme}
                            className="btn btn-secondary"
                            style={{ padding: '7px', borderRadius: '8px' }}
                            title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
                            aria-label="تبديل المظهر"
                        >
                            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                        </button>
                        {isOpen && (
                            <button
                                type="button"
                                onClick={onClose}
                                className="btn btn-secondary"
                                style={{ padding: '7px', borderRadius: '8px' }}
                                aria-label="إغلاق القائمة"
                            >
                                <X size={16} />
                            </button>
                        )}
                    </div>
                </div>

                <nav onClick={onClose}>
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onOpenQuickSearch?.();
                        }}
                        className="btn btn-secondary"
                        style={{
                            width: '100%',
                            justifyContent: 'space-between',
                            padding: '8px 12px',
                            marginBottom: '8px',
                            fontSize: '12.5px',
                            color: 'var(--text-muted)'
                        }}
                    >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                            <Search size={14} />
                            بحث سريع...
                        </span>
                        <kbd style={{ fontSize: '11px', opacity: 0.75 }}>Ctrl+K</kbd>
                    </button>
                    {(can('dashboard.view') || can('reports.view')) && <div className="nav-section-label">النظرة العامة</div>}
                    {can('dashboard.view') && (
                        <NavLink to="/" className={linkClass} end>
                            <LayoutDashboard size={18} />
                            <span>لوحة القيادة</span>
                        </NavLink>
                    )}
                    {can('reports.view') && (
                        <NavLink to="/reports" className={linkClass}>
                            <FileText size={18} />
                            <span>التقارير والتحليلات</span>
                        </NavLink>
                    )}

                    {(can('stores.view') || can('products.view') || can('orders.view') || can('customers.view')) && (
                        <div className="nav-section-label">التجارة والمتاجر</div>
                    )}
                    {can('stores.view') && (
                        <>
                            <NavLink to="/merchants" className={linkClass}>
                                <Store size={18} />
                                <span>التجار والمتاجر</span>
                            </NavLink>
                            <NavLink to="/featured-stores" className={linkClass}>
                                <Star size={18} />
                                <span>المتاجر المميزة</span>
                            </NavLink>
                        </>
                    )}
                    {can('products.view') && (
                        <NavLink to="/products" className={linkClass}>
                            <Package size={18} />
                            <span>المنتجات</span>
                        </NavLink>
                    )}
                    {can('orders.view') && (
                        <NavLink to="/orders" className={linkClass} style={{ justifyContent: 'space-between' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                                <ShoppingBag size={18} />
                                <span>الطلبات والحوالات</span>
                            </span>
                            {alerts.pendingReceiptsCount > 0 && (
                                <span style={{
                                    background: '#d97706',
                                    color: '#fff',
                                    borderRadius: '999px',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    padding: '1px 7px'
                                }}>
                                    {alerts.pendingReceiptsCount}
                                </span>
                            )}
                        </NavLink>
                    )}
                    {can('customers.view') && (
                        <NavLink to="/customers" className={linkClass}>
                            <Users size={18} />
                            <span>العملاء</span>
                        </NavLink>
                    )}

                    {(can('categories.manage') || can('cities.manage') || can('banners.manage') || can('coupons.manage') || can('subscriptions.manage')) && (
                        <div className="nav-section-label">التصنيف والتسويق</div>
                    )}
                    {can('categories.manage') && (
                        <NavLink to="/categories" className={linkClass}>
                            <ListTree size={18} />
                            <span>التصنيفات</span>
                        </NavLink>
                    )}
                    {can('cities.manage') && (
                        <NavLink to="/cities" className={linkClass}>
                            <MapPin size={18} />
                            <span>المحافظات والمناطق</span>
                        </NavLink>
                    )}
                    {can('banners.manage') && (
                        <NavLink to="/banners" className={linkClass}>
                            <Image size={18} />
                            <span>إعلانات البنرات</span>
                        </NavLink>
                    )}
                    {can('coupons.manage') && (
                        <NavLink to="/coupons" className={linkClass}>
                            <Tag size={18} />
                            <span>كوبونات الخصم</span>
                        </NavLink>
                    )}
                    {can('subscriptions.manage') && (
                        <NavLink to="/subscriptions" className={linkClass}>
                            <CreditCard size={18} />
                            <span>خطط الاشتراكات</span>
                        </NavLink>
                    )}

                    {(can('reviews.moderate') || can('support.tickets') || can('support.password_resets') || can('notifications.send') || can('logs.view')) && (
                        <div className="nav-section-label">الدعم والرقابة</div>
                    )}
                    {can('reviews.moderate') && (
                        <NavLink to="/reviews" className={linkClass}>
                            <StarHalf size={18} />
                            <span>التقييمات</span>
                        </NavLink>
                    )}
                    {(can('support.tickets') || can('support.password_resets')) && (
                        <NavLink to="/tickets" className={linkClass}>
                            <MessageSquare size={18} />
                            <span>تذاكر الدعم</span>
                        </NavLink>
                    )}
                    {can('notifications.send') && (
                        <NavLink to="/notifications" className={linkClass}>
                            <Bell size={18} />
                            <span>الإشعارات</span>
                        </NavLink>
                    )}
                    {can('logs.view') && (
                        <NavLink to="/logs" className={linkClass}>
                            <Activity size={18} />
                            <span>سجل النشاطات</span>
                        </NavLink>
                    )}

                    {(can('admins.manage') || can('settings.manage') || can('settings.legal')) && (
                        <div className="nav-section-label">الإعدادات</div>
                    )}
                    {can('admins.manage') && (
                        <NavLink to="/admins" className={linkClass}>
                            <Shield size={18} />
                            <span>المشرفين والصلاحيات</span>
                        </NavLink>
                    )}
                    {can('settings.manage') && (
                        <>
                            <NavLink to="/payment-methods" className={linkClass}>
                                <Wallet size={18} />
                                <span>طرق الدفع والمحافظ</span>
                            </NavLink>
                            <NavLink to="/settings" className={linkClass}>
                                <Settings size={18} />
                                <span>إعدادات النظام</span>
                            </NavLink>
                        </>
                    )}
                    {can('settings.legal') && (
                        <NavLink to="/legal-settings" className={linkClass}>
                            <FileText size={18} />
                            <span>الصفحات القانونية</span>
                        </NavLink>
                    )}
                </nav>

                <div className="sidebar-footer">
                    <button
                        type="button"
                        onClick={() => setShowLogoutDialog(true)}
                        className="btn btn-ghost-danger"
                        style={{ width: '100%' }}
                    >
                        <LogOut size={17} />
                        <span>تسجيل الخروج</span>
                    </button>
                </div>
            </aside>

            <ConfirmDialog
                open={showLogoutDialog}
                title="تأكيد تسجيل الخروج"
                message="هل أنت متأكد من رغبتك في إنهاء الجلسة الحالية وتسجيل الخروج من لوحة التحكم؟"
                confirmLabel="تسجيل الخروج"
                cancelLabel="بقاء"
                variant="danger"
                onConfirm={() => {
                    setShowLogoutDialog(false);
                    disconnectAdminSocket();
                    onLogout();
                }}
                onCancel={() => setShowLogoutDialog(false)}
            />
            {liveToast && (
                <button
                    type="button"
                    onClick={() => {
                        const target = liveToast.route || '/orders';
                        setLiveToast(null);
                        navigate(target);
                    }}
                    style={{
                        position: 'fixed',
                        bottom: '20px',
                        left: '20px',
                        zIndex: 1200,
                        background: '#059669',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '12px',
                        padding: '12px 18px',
                        fontWeight: 700,
                        fontSize: '13.5px',
                        boxShadow: '0 10px 30px rgba(5, 150, 105, 0.35)',
                        cursor: 'pointer'
                    }}
                >
                    🔔 {liveToast.title}
                </button>
            )}
        </>
    );
};

export default Sidebar;
