import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Menu, ShieldAlert } from 'lucide-react';
import api from './api/axios';
import Sidebar from './components/Sidebar';
import QuickSearch from './components/QuickSearch';
import Login from './pages/Login';

// Lazy-loaded route chunks for lightweight CPU & memory usage
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Customers = lazy(() => import('./pages/Customers'));
const Merchants = lazy(() => import('./pages/Merchants'));
const Products = lazy(() => import('./pages/Products'));
const Orders = lazy(() => import('./pages/Orders'));
const Subscriptions = lazy(() => import('./pages/Subscriptions'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Reports = lazy(() => import('./pages/Reports'));
const Logs = lazy(() => import('./pages/Logs'));
const Admins = lazy(() => import('./pages/Admins'));
const Settings = lazy(() => import('./pages/Settings'));
const LegalSettings = lazy(() => import('./pages/LegalSettings'));
const PaymentMethods = lazy(() => import('./pages/PaymentMethods'));
const FeaturedStores = lazy(() => import('./pages/FeaturedStores'));
const Banners = lazy(() => import('./pages/Banners'));
const Categories = lazy(() => import('./pages/Categories'));
const Cities = lazy(() => import('./pages/Cities'));
const Tickets = lazy(() => import('./pages/Tickets'));
const Reviews = lazy(() => import('./pages/Reviews'));
const Coupons = lazy(() => import('./pages/Coupons'));

const PageLoader = () => (
  <div className="glass-card" style={{ textAlign: 'center', padding: '48px 24px', margin: '24px auto', maxWidth: '420px' }}>
    <div style={{ fontWeight: 700, color: 'var(--primary-color)', marginBottom: '6px' }}>جاري تحميل الصفحة...</div>
    <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>يرجى الانتظار لحظة</div>
  </div>
);

const PermissionGuard = ({ perm, hasPermission, children }) => {
  if (!perm || hasPermission(perm)) {
    return children;
  }
  return (
    <div className="glass-card" style={{ textAlign: 'center', padding: '48px 24px', maxWidth: '520px', margin: '48px auto' }}>
      <ShieldAlert size={42} color="var(--danger)" style={{ marginBottom: '14px' }} />
      <h2 style={{ marginBottom: '8px' }}>غير مصرح لك بالوصول</h2>
      <p style={{ margin: 0 }}>لا يملك حسابك الصلاحية المطلوبة لعرض هذه الصفحة. يرجى مراجعة المدير العام.</p>
    </div>
  );
};

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('adminToken'));
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('adminUser');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [theme, setTheme] = useState(localStorage.getItem('adminTheme') || 'light');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);

  const fetchCurrentUser = useCallback(async () => {
    if (!localStorage.getItem('adminToken')) return;
    try {
      const res = await api.get('/auth/me');
      if (res.data?.data) {
        setCurrentUser(res.data.data);
        localStorage.setItem('adminUser', JSON.stringify(res.data.data));
      }
    } catch {
      // Handled by axios interceptor if 401
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchCurrentUser();
    }
  }, [isAuthenticated, fetchCurrentUser]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (theme === 'dark') {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
    localStorage.setItem('adminTheme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
    fetchCurrentUser();
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    setCurrentUser(null);
    setIsAuthenticated(false);
  };

  const hasPermission = useCallback(
    (perm) => {
      if (!perm) return true;
      let perms = currentUser?.permissions;
      if (typeof perms === 'string') {
        try {
          perms = JSON.parse(perms);
        } catch {
          perms = null;
        }
      }
      if (!perms || (Array.isArray(perms) && perms.includes('*'))) return true;
      if (!Array.isArray(perms)) return false;

      // توسيع الصلاحيات الشاملة إلى صلاحياتها الفرعية
      const aliases = {
        'stores.manage': ['stores.approve', 'stores.block', 'stores.featured', 'stores.controls', 'stores.settle', 'finance.ledger'],
        'marketing.manage': ['banners.manage', 'coupons.manage', 'categories.manage', 'cities.manage'],
        'support.manage': ['support.tickets', 'support.password_resets', 'reviews.moderate', 'faq.manage'],
        'admins.manage': ['admins.view', 'admins.create', 'admins.permissions', 'admins.delete'],
        'security.manage': ['customers.force_logout'],
        'settings.manage': ['system.cache', 'system.backup', 'settings.legal'],
        'reports.view': ['finance.ledger']
      };
      const expanded = new Set(perms);
      perms.forEach((p) => {
        (aliases[p] || []).forEach((child) => expanded.add(child));
      });
      if (expanded.has(perm)) return true;

      // Support granular sub-permissions unlocking parent section routes
      const sectionGrants = {
        'stores.view': ['stores.manage', 'stores.approve', 'stores.block', 'stores.featured', 'stores.controls', 'stores.settle'],
        'marketing.manage': ['banners.manage', 'coupons.manage', 'categories.manage', 'cities.manage'],
        'support.manage': ['support.tickets', 'support.password_resets', 'reviews.moderate', 'faq.manage'],
        'reports.view': ['finance.ledger', 'reports.export'],
        'admins.manage': ['admins.view', 'admins.create', 'admins.permissions', 'admins.delete'],
        'settings.manage': ['system.cache', 'system.backup', 'settings.legal']
      };
      return (sectionGrants[perm] || []).some((sub) => expanded.has(sub));
    },
    [currentUser]
  );

  if (!isAuthenticated) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <Router>
      <div className="admin-layout">
        <Sidebar
          onLogout={handleLogout}
          theme={theme}
          toggleTheme={toggleTheme}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onOpenQuickSearch={() => setQuickSearchOpen(true)}
          hasPermission={hasPermission}
        />
        <QuickSearch open={quickSearchOpen} onClose={() => setQuickSearchOpen(false)} />
        <main className="main-content">
          <div className="mobile-topbar">
            <div className="brand-mark-wrap">
              <span className="brand-mark" style={{ width: '30px', height: '30px', fontSize: '15px' }}>S</span>
              <span style={{ fontWeight: 700, fontSize: '15px' }}>Sellink Admin</span>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="btn btn-secondary"
              style={{ padding: '8px' }}
              aria-label="فتح القائمة"
            >
              <Menu size={18} />
            </button>
          </div>

          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<PermissionGuard perm="dashboard.view" hasPermission={hasPermission}><Dashboard /></PermissionGuard>} />
              <Route path="/customers" element={<PermissionGuard perm="customers.view" hasPermission={hasPermission}><Customers /></PermissionGuard>} />
              <Route path="/merchants" element={<PermissionGuard perm="stores.view" hasPermission={hasPermission}><Merchants /></PermissionGuard>} />
              <Route path="/featured-stores" element={<PermissionGuard perm="stores.view" hasPermission={hasPermission}><FeaturedStores /></PermissionGuard>} />
              <Route path="/banners" element={<PermissionGuard perm="banners.manage" hasPermission={hasPermission}><Banners /></PermissionGuard>} />
              <Route path="/categories" element={<PermissionGuard perm="categories.manage" hasPermission={hasPermission}><Categories /></PermissionGuard>} />
              <Route path="/cities" element={<PermissionGuard perm="cities.manage" hasPermission={hasPermission}><Cities /></PermissionGuard>} />
              <Route path="/products" element={<PermissionGuard perm="products.view" hasPermission={hasPermission}><Products /></PermissionGuard>} />
              <Route path="/orders" element={<PermissionGuard perm="orders.view" hasPermission={hasPermission}><Orders /></PermissionGuard>} />
              <Route path="/subscriptions" element={<PermissionGuard perm="subscriptions.manage" hasPermission={hasPermission}><Subscriptions /></PermissionGuard>} />
              <Route path="/notifications" element={<PermissionGuard perm="notifications.send" hasPermission={hasPermission}><Notifications /></PermissionGuard>} />
              <Route path="/reports" element={<PermissionGuard perm="reports.view" hasPermission={hasPermission}><Reports /></PermissionGuard>} />
              <Route path="/logs" element={<PermissionGuard perm="logs.view" hasPermission={hasPermission}><Logs /></PermissionGuard>} />
              <Route path="/admins" element={<PermissionGuard perm="admins.manage" hasPermission={hasPermission}><Admins /></PermissionGuard>} />
              <Route path="/settings" element={<PermissionGuard perm="settings.manage" hasPermission={hasPermission}><Settings /></PermissionGuard>} />
              <Route path="/payment-methods" element={<PermissionGuard perm="settings.manage" hasPermission={hasPermission}><PaymentMethods /></PermissionGuard>} />
              <Route path="/legal-settings" element={<PermissionGuard perm="settings.legal" hasPermission={hasPermission}><LegalSettings /></PermissionGuard>} />
              <Route path="/tickets" element={<PermissionGuard perm="support.tickets" hasPermission={hasPermission}><Tickets /></PermissionGuard>} />
              <Route path="/reviews" element={<PermissionGuard perm="reviews.moderate" hasPermission={hasPermission}><Reviews /></PermissionGuard>} />
              <Route path="/coupons" element={<PermissionGuard perm="coupons.manage" hasPermission={hasPermission}><Coupons /></PermissionGuard>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </Router>
  );
}

export default App;
