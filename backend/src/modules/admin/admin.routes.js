const express = require('express');
const {
    getUsers,
    toggleUserBlock,
    updateUser,
    deleteUser,
    getStores,
    approveStore,
    rejectStore,
    toggleStoreFeatured,
    updateStoreControls,
    getStoreHealthReport,
    getDelayedOrders,
    previewStoreAsAdmin,
    getAdminAlerts,
    exportPlatformBackup,
    getPasswordResetRequests,
    resolvePasswordResetRequest,
    getFinancialLedger,
    settleStoreCommission,
    getAllProducts,
    toggleProductStatus,
    getAllOrders,
    updateOrderStatus,
    getDashboardStats,
    getAdmins,
    getPermissionsCatalog,
    createAdmin,
    updateAdmin,
    updateAdminPermissions,
    deleteAdmin,
    getAllAds,
    createAdminAd,
    updateAdminAd,
    deleteAdminAd,
    toggleProductFeatured,
    getMerchants,
    clearSystemCache,
    forceLogoutUser,
    getReportsOverview,
    getSystemHealth
} = require('./admin.controller');
const { protect, authorize, requirePermission } = require('../../middleware/auth');
const {
    getAuditLogs,
    cleanupLogs,
    getBlockedIps,
    blockIp,
    unblockIp
} = require('../auditLogs/auditLog.controller');

const router = express.Router();

// جميع مسارات الإدارة تتطلب تسجيل الدخول وصلاحية أدمن
router.use(protect, authorize('admin'));

// مسارات الإحصائيات
router.route('/dashboard/stats')
    .get(requirePermission('dashboard.view'), getDashboardStats);

// كتالوج الصلاحيات
router.get('/permissions', getPermissionsCatalog);

// مسارات السجلات والأمان
router.route('/logs')
    .get(requirePermission('logs.view'), getAuditLogs);
router.delete('/logs/cleanup', requirePermission('security.manage'), cleanupLogs);
router.get('/security/blocked-ips', requirePermission('security.manage'), getBlockedIps);
router.post('/security/block-ip', requirePermission('security.manage'), blockIp);
router.delete('/security/unblock-ip/:id', requirePermission('security.manage'), unblockIp);

// مسارات المستخدمين
router.route('/users')
    .get(requirePermission('customers.view'), getUsers);
router.route('/users/:id')
    .put(requirePermission('customers.manage'), updateUser)
    .delete(requirePermission('customers.manage'), deleteUser);
router.route('/users/:id/block')
    .put(requirePermission('customers.manage'), toggleUserBlock);
router.post('/users/:id/force-logout', requirePermission('customers.force_logout'), forceLogoutUser);

// مسارات المتاجر والتجار
router.route('/stores')
    .get(requirePermission('stores.view'), getStores);
router.route('/merchants')
    .get(requirePermission('stores.view'), getMerchants);
router.route('/stores/:id/approve')
    .put(requirePermission('stores.approve'), approveStore);
router.route('/stores/:id/reject')
    .put(requirePermission('stores.block'), rejectStore);
router.route('/stores/:id/featured')
    .put(requirePermission('stores.featured'), toggleStoreFeatured);
router.route('/stores/:id/controls')
    .put(requirePermission('stores.controls'), updateStoreControls);
router.get('/stores/health', requirePermission('stores.view'), getStoreHealthReport);
router.get('/stores/:id/preview', requirePermission('stores.view'), previewStoreAsAdmin);
router.get('/orders/delayed', requirePermission('orders.view'), getDelayedOrders);
router.get('/ledger', requirePermission('finance.ledger'), getFinancialLedger);
router.post('/stores/:id/settle', requirePermission('stores.settle'), settleStoreCommission);

// مسارات المنتجات
router.route('/products')
    .get(requirePermission('products.view'), getAllProducts);
router.route('/products/:id/status')
    .put(requirePermission('products.manage'), toggleProductStatus);
router.route('/products/:id/featured')
    .put(requirePermission('products.manage'), toggleProductFeatured);

// مسارات الطلبات
router.route('/orders')
    .get(requirePermission('orders.view'), getAllOrders);
router.route('/orders/:id/status')
    .put(requirePermission('orders.manage'), updateOrderStatus);
router.put(
    '/orders/:id/verify-payment',
    requirePermission('orders.manage'),
    require('../orders/order.controller').verifyOrderPayment
);

// مسارات المشرفين (Admins)
router.route('/admins')
    .get(requirePermission('admins.view'), getAdmins)
    .post(requirePermission('admins.create'), createAdmin);
router.route('/admins/:id')
    .put(requirePermission('admins.permissions'), updateAdmin)
    .delete(requirePermission('admins.delete'), deleteAdmin);
router.patch('/admins/:id/permissions', requirePermission('admins.permissions'), updateAdminPermissions);

// مسارات الإعلانات والبنرات
router.route('/ads')
    .get(requirePermission('banners.manage'), getAllAds)
    .post(requirePermission('banners.manage'), createAdminAd);
router.route('/ads/:id')
    .put(requirePermission('banners.manage'), updateAdminAd)
    .delete(requirePermission('banners.manage'), deleteAdminAd);

// مسار تفريغ الكاش والتنبيهات والنسخ الاحتياطي
router.post('/cache/clear', requirePermission('system.cache'), clearSystemCache);
router.get('/system/health', requirePermission('dashboard.view'), getSystemHealth);
router.get('/reports/overview', requirePermission('reports.view'), getReportsOverview);
router.get('/alerts', requirePermission('dashboard.view'), getAdminAlerts);
router.get('/backup/export', requirePermission('system.backup'), exportPlatformBackup);
router.get('/password-resets', requirePermission('support.password_resets'), getPasswordResetRequests);
router.post('/password-resets/:id/resolve', requirePermission('support.password_resets'), resolvePasswordResetRequest);

module.exports = router;
