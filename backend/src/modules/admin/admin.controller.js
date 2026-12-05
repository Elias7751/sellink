const User = require('../users/user.model');
const Store = require('../stores/store.model');
const Order = require('../orders/order.model');
const Product = require('../products/product.model');
const ApiError = require('../../utils/ApiError');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { getPagination, getPagingData } = require('../../utils/pagination');
const { clearCache } = require('../../middleware/cache');

// ==========================================
// الإحصائيات (Dashboard)
// ==========================================

// @desc    جلب إحصائيات لوحة القيادة
// @route   GET /api/v1/admin/dashboard/stats
// @access  Private (Admin)
exports.getDashboardStats = asyncHandler(async (req, res, next) => {
    const { Op } = require('sequelize');
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
    const now = new Date();
    const inSevenDays = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const StoreSubscription = require('../subscriptions/storeSubscription.model');

    const [
        usersCount,
        storesCount,
        productsCount,
        ordersCount,
        todayOrdersList,
        pendingReceiptsCount,
        pendingStoresCount,
        delayedOrdersCount,
        expiringSubscriptionsCount
    ] = await Promise.all([
        User.count({ where: { role: { [Op.ne]: 'admin' } } }),
        Store.count(),
        Product.count(),
        Order.count(),
        Order.findAll({
            where: { created_at: { [Op.gte]: startOfToday } },
            attributes: ['totalAmount', 'status']
        }),
        Order.count({ where: { paymentStatus: 'pending_verification' } }).catch(() => 0),
        Store.count({ where: { status: 'pending' } }).catch(() => 0),
        Order.count({ where: { status: 'pending', created_at: { [Op.lt]: fifteenMinsAgo } } }).catch(() => 0),
        StoreSubscription.count({
            where: { status: 'active', endDate: { [Op.between]: [now, inSevenDays] } }
        }).catch(() => 0)
    ]);

    const todayOrders = todayOrdersList.length;
    const todayRevenue = Math.round(
        todayOrdersList
            .filter((o) => o.status !== 'cancelled')
            .reduce((sum, o) => sum + parseFloat(o.totalAmount || 0), 0)
    );

    // إحصائيات إضافية (أكثر المنتجات مشاهدة)
    const topProducts = await Product.findAll({
        order: [['viewsCount', 'DESC']],
        limit: 5,
        attributes: ['id', 'name', 'viewsCount', 'price', 'images']
    });

    // إحصائيات آخر 7 أيام للرسوم البيانية
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const recentOrders = await Order.findAll({
        where: {
            created_at: { [Op.gte]: sevenDaysAgo }
        },
        attributes: ['totalAmount', 'created_at']
    });

    const daysMap = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const weeklyData = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dayName = daysMap[d.getDay()];
        const dateStr = d.toISOString().split('T')[0];

        const dayOrders = recentOrders.filter(o => {
            const oDate = new Date(o.created_at).toISOString().split('T')[0];
            return oDate === dateStr;
        });

        const daySales = dayOrders.reduce((sum, o) => sum + parseFloat(o.totalAmount || 0), 0);
        weeklyData.push({
            name: dayName,
            date: dateStr,
            orders: dayOrders.length,
            sales: Math.round(daySales)
        });
    }

    res.status(200).json(new ApiResponse(200, {
        counts: {
            users: usersCount,
            stores: storesCount,
            products: productsCount,
            orders: ordersCount
        },
        todayStats: {
            todayOrders,
            todayRevenue,
            pendingReceiptsCount,
            pendingStoresCount,
            delayedOrdersCount,
            expiringSubscriptionsCount
        },
        topProducts,
        weeklyData
    }, 'تم جلب الإحصائيات بنجاح'));
});

// ==========================================
// إدارة المستخدمين
// ==========================================

// @desc    جلب جميع المستخدمين
// @route   GET /api/v1/admin/users
// @access  Private (Admin)
exports.getUsers = asyncHandler(async (req, res, next) => {
    const { Op } = require('sequelize');
    const users = await User.findAll({
        where: { role: { [Op.ne]: 'admin' } },
        attributes: { exclude: ['password'] },
        order: [['created_at', 'DESC']]
    });
    res.status(200).json(new ApiResponse(200, users, 'تم جلب المستخدمين بنجاح'));
});

// @desc    حظر/إلغاء حظر مستخدم
// @route   PUT /api/v1/admin/users/:id/block
// @access  Private (Admin)
exports.toggleUserBlock = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const user = await User.findByPk(id);

    if (!user) {
        return next(new ApiError(404, 'المستخدم غير موجود'));
    }

    const newStatus = user.status === 'blocked' ? 'active' : 'blocked';
    await user.update({ status: newStatus });

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: newStatus === 'blocked' ? 'حظر' : 'إلغاء حظر',
        targetType: 'user',
        targetId: user.id,
        details: `تم ${newStatus === 'blocked' ? 'حظر' : 'إلغاء حظر'} المستخدم ${user.fullName} (${user.phone})`,
        req
    });

    res.status(200).json(new ApiResponse(200, user, `تم ${newStatus === 'blocked' ? 'حظر' : 'إلغاء حظر'} المستخدم بنجاح`));
});

// @desc    تعديل بيانات مستخدم
// @route   PUT /api/v1/admin/users/:id
// @access  Private (Admin)
exports.updateUser = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const { fullName, email, phone, status } = req.body;

    const user = await User.findByPk(id);
    if (!user) {
        return next(new ApiError(404, 'المستخدم غير موجود'));
    }

    // التحقق من عدم تكرار الهاتف أو البريد الإلكتروني
    if (phone && phone !== user.phone) {
        const existingPhone = await User.findOne({ where: { phone } });
        if (existingPhone) {
            return next(new ApiError(400, 'رقم الهاتف هذا مسجل بالفعل لمستخدم آخر'));
        }
    }

    if (email && email !== user.email) {
        const existingEmail = await User.findOne({ where: { email } });
        if (existingEmail) {
            return next(new ApiError(400, 'البريد الإلكتروني هذا مسجل بالفعل لمستخدم آخر'));
        }
    }

    await user.update({ fullName, email, phone, status });

    res.status(200).json(new ApiResponse(200, user, 'تم تحديث بيانات المستخدم بنجاح'));
});

// @desc    حذف مستخدم
// @route   DELETE /api/v1/admin/users/:id
// @access  Private (Admin)
exports.deleteUser = asyncHandler(async (req, res, next) => {
    const { id } = req.params;

    const user = await User.findByPk(id);
    if (!user) {
        return next(new ApiError(404, 'المستخدم غير موجود'));
    }

    await user.destroy();

    res.status(200).json(new ApiResponse(200, null, 'تم حذف المستخدم بنجاح'));
});

// ==========================================
// إدارة المتاجر
// ==========================================

// @desc    جلب جميع المتاجر
// @route   GET /api/v1/admin/stores
// @access  Private (Admin)
exports.getStores = asyncHandler(async (req, res, next) => {
    const stores = await Store.findAll({
        include: [{ model: User, as: 'owner', attributes: ['fullName', 'phone'] }]
    });
    res.status(200).json(new ApiResponse(200, stores, 'تم جلب المتاجر بنجاح'));
});

// @desc    جلب جميع التجار (المستخدمين بدور تاجر) مع متاجرهم
// @route   GET /api/v1/admin/merchants
// @access  Private (Admin)
exports.getMerchants = asyncHandler(async (req, res, next) => {
    const { page, limit, search, status } = req.query;
    const { Op } = require('sequelize');

    const storeWhere = {};
    if (status && status !== 'all') {
        storeWhere.status = status;
    }
    if (Array.isArray(req.user?.scopedCityIds) && req.user.scopedCityIds.length > 0) {
        storeWhere.cityId = { [Op.in]: req.user.scopedCityIds };
    }
    if (Array.isArray(req.user?.scopedCategoryIds) && req.user.scopedCategoryIds.length > 0) {
        storeWhere.categoryId = { [Op.in]: req.user.scopedCategoryIds };
    }

    const userWhere = { role: 'store_owner' };
    if (search && search.trim()) {
        const q = `%${search.trim()}%`;
        userWhere[Op.or] = [
            { fullName: { [Op.like]: q } },
            { phone: { [Op.like]: q } },
            { email: { [Op.like]: q } }
        ];
    }

    const includeStore = [{
        model: Store,
        as: 'stores',
        where: Object.keys(storeWhere).length ? storeWhere : undefined,
        required: Object.keys(storeWhere).length > 0
    }];

    if (page || limit) {
        const { limit: qLimit, offset } = getPagination(page, limit || 20);
        const data = await User.findAndCountAll({
            where: userWhere,
            include: includeStore,
            order: [['created_at', 'DESC']],
            limit: qLimit,
            offset,
            distinct: true
        });
        return res.status(200).json(new ApiResponse(200, getPagingData(data, page, qLimit), 'تم جلب التجار بنجاح'));
    }

    const merchants = await User.findAll({
        where: userWhere,
        include: includeStore,
        order: [['created_at', 'DESC']],
        limit: 100
    });
    res.status(200).json(new ApiResponse(200, merchants, 'تم جلب التجار بنجاح'));
});

// @desc    الموافقة على متجر
// @route   PUT /api/v1/admin/stores/:id/approve
// @access  Private (Admin)
exports.approveStore = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const store = await Store.findByPk(id);

    if (!store) {
        return next(new ApiError(404, 'المتجر غير موجود'));
    }

    await store.update({ status: 'active' });
    await clearCache('cache:/api/v1/stores*');

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'قبول',
        targetType: 'store',
        targetId: store.id,
        details: `تمت الموافقة على متجر "${store.nameAr}"`,
        req
    });

    res.status(200).json(new ApiResponse(200, store, 'تم الموافقة على المتجر بنجاح'));
});

// @desc    رفض متجر
// @route   PUT /api/v1/admin/stores/:id/reject
// @access  Private (Admin)
exports.rejectStore = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const store = await Store.findByPk(id);

    if (!store) {
        return next(new ApiError(404, 'المتجر غير موجود'));
    }

    await store.update({ status: 'rejected' });
    await clearCache('cache:/api/v1/stores*');

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'رفض',
        targetType: 'store',
        targetId: store.id,
        details: `تم رفض متجر "${store.nameAr}"`,
        req
    });

    res.status(200).json(new ApiResponse(200, store, 'تم رفض المتجر بنجاح'));
});

// @desc    تمييز/إلغاء تمييز متجر
// @route   PUT /api/v1/admin/stores/:id/featured
// @access  Private (Admin)
exports.toggleStoreFeatured = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const store = await Store.findByPk(id);

    if (!store) {
        return next(new ApiError(404, 'المتجر غير موجود'));
    }

    const newFeatured = !store.isFeatured;
    await store.update({ isFeatured: newFeatured });
    await clearCache('cache:/api/v1/stores*');

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: newFeatured ? 'تمييز' : 'إلغاء تمييز',
        targetType: 'store',
        targetId: store.id,
        details: `تم ${newFeatured ? 'تمييز' : 'إلغاء تمييز'} متجر "${store.nameAr}"`,
        req
    });

    res.status(200).json(new ApiResponse(200, store, `تم ${newFeatured ? 'تمييز' : 'إلغاء تمييز'} المتجر بنجاح`));
});

// @desc    تحديث صلاحيات وحدود وضوابط المتجر
// @route   PUT /api/v1/admin/stores/:id/controls
// @access  Private (Admin)
exports.updateStoreControls = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const {
        status,
        isFeatured,
        featuredUntil,
        capabilities,
        maxProducts,
        commissionRate,
        minOrderAmount,
        deliveryFee,
        adminNotes
    } = req.body;

    const store = await Store.findByPk(id);
    if (!store) {
        return next(new ApiError(404, 'المتجر غير موجود'));
    }

    const { DEFAULT_STORE_CAPABILITIES } = require('../../config/permissions');
    const updatePayload = {};

    if (status && ['pending', 'active', 'blocked', 'closed'].includes(status)) {
        updatePayload.status = status;
    }
    if (typeof isFeatured === 'boolean') {
        updatePayload.isFeatured = isFeatured;
        if (!isFeatured) updatePayload.featuredUntil = null;
    }
    if (featuredUntil !== undefined) {
        updatePayload.featuredUntil = featuredUntil ? new Date(featuredUntil) : null;
        if (featuredUntil && new Date(featuredUntil) > new Date()) {
            updatePayload.isFeatured = true;
        }
    }
    if (capabilities && typeof capabilities === 'object') {
        const merged = { ...DEFAULT_STORE_CAPABILITIES, ...(store.capabilities || {}) };
        for (const key of Object.keys(DEFAULT_STORE_CAPABILITIES)) {
            if (typeof capabilities[key] === 'boolean') {
                merged[key] = capabilities[key];
            }
        }
        updatePayload.capabilities = merged;
    }
    if (maxProducts !== undefined && !Number.isNaN(Number(maxProducts))) {
        updatePayload.maxProducts = Math.max(0, parseInt(maxProducts, 10));
    }
    if (commissionRate !== undefined && !Number.isNaN(Number(commissionRate))) {
        updatePayload.commissionRate = Math.min(100, Math.max(0, Number(commissionRate)));
    }
    if (minOrderAmount !== undefined && !Number.isNaN(Number(minOrderAmount))) {
        updatePayload.minOrderAmount = Math.max(0, Number(minOrderAmount));
    }
    if (deliveryFee !== undefined && !Number.isNaN(Number(deliveryFee))) {
        updatePayload.deliveryFee = Math.max(0, Number(deliveryFee));
    }
    if (adminNotes !== undefined) {
        updatePayload.adminNotes = adminNotes;
    }

    await store.update(updatePayload);
    await clearCache('cache:/api/v1/stores*');

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'تحديث ضوابط المتجر',
        targetType: 'store',
        targetId: store.id,
        details: `تم تحديث صلاحيات وحدود متجر "${store.nameAr}"`,
        severity: 'warning',
        metadata: updatePayload,
        req
    });

    res.status(200).json(new ApiResponse(200, store, 'تم تحديث ضوابط وصلاحيات المتجر بنجاح'));
});

// ==========================================
// إدارة المنتجات
// ==========================================

// @desc    جلب جميع المنتجات
// @route   GET /api/v1/admin/products
// @access  Private (Admin)
exports.getAllProducts = asyncHandler(async (req, res, next) => {
    const { page, limit } = req.query;
    if (page || limit) {
        const { limit: qLimit, offset } = getPagination(page, limit || 20);
        const data = await Product.findAndCountAll({
            include: [
                { model: Store, as: 'store', attributes: ['nameAr', 'nameEn'] },
                { model: require('../categories/category.model'), as: 'category', attributes: ['nameAr', 'nameEn'] }
            ],
            order: [['created_at', 'DESC']],
            limit: qLimit,
            offset,
            distinct: true
        });
        return res.status(200).json(new ApiResponse(200, getPagingData(data, page, qLimit), 'تم جلب المنتجات بنجاح'));
    }

    const products = await Product.findAll({
        include: [
            { model: Store, as: 'store', attributes: ['nameAr', 'nameEn'] },
            { model: require('../categories/category.model'), as: 'category', attributes: ['nameAr', 'nameEn'] }
        ],
        order: [['created_at', 'DESC']],
        limit: 100
    });
    res.status(200).json(new ApiResponse(200, products, 'تم جلب المنتجات بنجاح'));
});

// @desc    تغيير حالة المنتج (إخفاء/إظهار)
// @route   PUT /api/v1/admin/products/:id/status
// @access  Private (Admin)
exports.toggleProductStatus = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const product = await Product.findByPk(id);

    if (!product) {
        return next(new ApiError(404, 'المنتج غير موجود'));
    }

    const newStatus = product.status === 'active' ? 'inactive' : 'active';
    await product.update({ status: newStatus });
    await clearCache('cache:/api/v1/products*');

    res.status(200).json(new ApiResponse(200, product, `تم ${newStatus === 'active' ? 'إظهار' : 'إخفاء'} المنتج بنجاح`));
});

// @desc    تمييز/إلغاء تمييز منتج
// @route   PUT /api/v1/admin/products/:id/featured
// @access  Private (Admin)
exports.toggleProductFeatured = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const product = await Product.findByPk(id);

    if (!product) {
        return next(new ApiError(404, 'المنتج غير موجود'));
    }

    const newFeatured = !product.isFeatured;
    await product.update({ isFeatured: newFeatured });
    await clearCache('cache:/api/v1/products*');

    res.status(200).json(new ApiResponse(200, product, `تم ${newFeatured ? 'تمييز' : 'إلغاء تمييز'} المنتج بنجاح`));
});

// ==========================================
// إدارة الطلبات
// ==========================================

// @desc    جلب جميع الطلبات
// @route   GET /api/v1/admin/orders
// @access  Private (Admin)
exports.getAllOrders = asyncHandler(async (req, res, next) => {
    const { Op } = require('sequelize');
    const { page, limit, paymentStatus, status, search, from, to } = req.query;

    const whereClause = {};
    if (paymentStatus && paymentStatus !== 'all') {
        whereClause.paymentStatus = paymentStatus;
    }
    if (status && status !== 'all') {
        whereClause.status = status;
    }
    if (from || to) {
        whereClause.created_at = {};
        if (from) whereClause.created_at[Op.gte] = new Date(`${from}T00:00:00.000Z`);
        if (to) whereClause.created_at[Op.lte] = new Date(`${to}T23:59:59.999Z`);
    }
    if (search && String(search).trim()) {
        const q = String(search).trim();
        whereClause[Op.or] = [
            { orderNumber: { [Op.like]: `%${q}%` } },
            { paymentReference: { [Op.like]: `%${q}%` } },
            { '$user.full_name$': { [Op.like]: `%${q}%` } },
            { '$user.phone$': { [Op.like]: `%${q}%` } },
            { '$store.name_ar$': { [Op.like]: `%${q}%` } }
        ];
    }

    const pendingReceiptsCount = await Order.count({
        where: { paymentStatus: 'pending_verification' }
    }).catch(() => 0);

    const include = [
        { model: User, as: 'user', attributes: ['fullName', 'phone'] },
        { model: Store, as: 'store', attributes: ['nameAr', 'nameEn'] }
    ];

    if (page || limit) {
        const { limit: qLimit, offset } = getPagination(page, limit || 20);
        const data = await Order.findAndCountAll({
            where: whereClause,
            include,
            order: [['created_at', 'DESC']],
            limit: qLimit,
            offset,
            subQuery: false,
            distinct: true
        });
        return res.status(200).json(new ApiResponse(200, {
            ...getPagingData(data, page, qLimit),
            pendingReceiptsCount
        }, 'تم جلب الطلبات بنجاح'));
    }

    const orders = await Order.findAll({
        where: whereClause,
        include,
        order: [['created_at', 'DESC']],
        limit: 100
    });
    res.status(200).json(new ApiResponse(200, orders, 'تم جلب الطلبات بنجاح'));
});

// @desc    تحديث حالة الطلب
// @route   PUT /api/v1/admin/orders/:id/status
// @access  Private (Admin)
exports.updateOrderStatus = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const { status } = req.body;

    const order = await Order.findByPk(id);

    if (!order) {
        return next(new ApiError(404, 'الطلب غير موجود'));
    }

    await order.update({ status });

    res.status(200).json(new ApiResponse(200, order, 'تم تحديث حالة الطلب بنجاح'));
});

// ==========================================
// إدارة المشرفين (Admins)
// ==========================================

// @desc    جلب جميع المشرفين
// @route   GET /api/v1/admin/admins
// @access  Private (Admin)
exports.getAdmins = asyncHandler(async (req, res, next) => {
    const admins = await User.findAll({
        where: { role: 'admin' },
        attributes: { exclude: ['password'] },
        order: [['created_at', 'DESC']]
    });
    res.status(200).json(new ApiResponse(200, admins, 'تم جلب المشرفين بنجاح'));
});

// @desc    جلب كتالوج الصلاحيات والقوالب الجاهزة
// @route   GET /api/v1/admin/permissions
// @access  Private (Admin)
exports.getPermissionsCatalog = asyncHandler(async (req, res, next) => {
    const {
        PERMISSION_GROUPS,
        ROLE_PRESETS,
        STORE_CAPABILITIES_CATALOG,
        DEFAULT_STORE_CAPABILITIES
    } = require('../../config/permissions');
    res.status(200).json(new ApiResponse(200, {
        groups: PERMISSION_GROUPS,
        presets: ROLE_PRESETS,
        storeCapabilities: STORE_CAPABILITIES_CATALOG,
        defaultStoreCapabilities: DEFAULT_STORE_CAPABILITIES
    }, 'تم جلب الصلاحيات بنجاح'));
});

// @desc    إنشاء مشرف جديد
// @route   POST /api/v1/admin/admins
// @access  Private (Admin)
exports.createAdmin = asyncHandler(async (req, res, next) => {
    const { fullName, email, phone, password, adminPreset, permissions, permissionsExpiresAt, scopedCityIds, scopedCategoryIds } = req.body;
    const { ROLE_PRESETS } = require('../../config/permissions');
    const normalizedPhone = phone ? String(phone).trim() : '';
    const normalizedEmail = email && String(email).trim() ? String(email).trim() : null;

    // التحقق من عدم تكرار الهاتف
    const existingPhone = await User.findOne({ where: { phone: normalizedPhone } });
    if (existingPhone) {
        return next(new ApiError(400, 'رقم الهاتف هذا مسجل بالفعل'));
    }

    if (normalizedEmail) {
        const existingEmail = await User.findOne({ where: { email: normalizedEmail } });
        if (existingEmail) {
            return next(new ApiError(400, 'البريد الإلكتروني هذا مسجل بالفعل'));
        }
    }

    let resolvedPerms = Array.isArray(permissions) && permissions.length > 0 ? permissions : null;
    if (!resolvedPerms && adminPreset && ROLE_PRESETS[adminPreset]) {
        resolvedPerms = ROLE_PRESETS[adminPreset].permissions;
    }
    if (!resolvedPerms) {
        resolvedPerms = ['dashboard.view'];
    }

    const admin = await User.create({
        fullName: fullName ? String(fullName).trim() : fullName,
        email: normalizedEmail,
        phone: normalizedPhone,
        password,
        role: 'admin',
        status: 'active',
        adminPreset: adminPreset || 'custom',
        permissions: resolvedPerms,
        permissionsExpiresAt: permissionsExpiresAt ? new Date(permissionsExpiresAt) : null,
        scopedCityIds: Array.isArray(scopedCityIds) && scopedCityIds.length > 0 ? scopedCityIds : null,
        scopedCategoryIds: Array.isArray(scopedCategoryIds) && scopedCategoryIds.length > 0 ? scopedCategoryIds : null
    });

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'إنشاء مشرف',
        targetType: 'user',
        targetId: admin.id,
        details: `تم إنشاء مشرف جديد "${admin.fullName}" (${admin.phone}) بقالب: ${admin.adminPreset}`,
        severity: 'critical',
        metadata: { permissions: resolvedPerms, adminPreset: admin.adminPreset },
        req
    });

    const adminResponse = admin.toJSON();
    delete adminResponse.password;

    res.status(201).json(new ApiResponse(201, adminResponse, 'تم إنشاء المشرف بنجاح'));
});

// @desc    تعديل بيانات وصلاحيات مشرف
// @route   PUT /api/v1/admin/admins/:id
// @access  Private (Admin)
exports.updateAdmin = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const { fullName, email, phone, status, password, adminPreset, permissions, permissionsExpiresAt, scopedCityIds, scopedCategoryIds } = req.body;

    const admin = await User.findOne({ where: { id, role: 'admin' } });
    if (!admin) {
        return next(new ApiError(404, 'المشرف غير موجود'));
    }

    const isTargetSuper = !admin.permissions || (Array.isArray(admin.permissions) && admin.permissions.includes('*'));
    const isActorSuper = !req.user.permissions || (Array.isArray(req.user.permissions) && req.user.permissions.includes('*'));
    if (isTargetSuper && !isActorSuper) {
        return next(new ApiError(403, 'لا يمكن لغير المدير العام تعديل حساب المدير العام'));
    }

    const normalizedPhone = phone !== undefined ? String(phone).trim() : admin.phone;
    const normalizedEmail = email !== undefined
        ? (email && String(email).trim() ? String(email).trim() : null)
        : admin.email;

    if (normalizedPhone && normalizedPhone !== admin.phone) {
        const existingPhone = await User.findOne({ where: { phone: normalizedPhone } });
        if (existingPhone) {
            return next(new ApiError(400, 'رقم الهاتف هذا مسجل بالفعل لمستخدم آخر'));
        }
    }

    if (normalizedEmail && normalizedEmail !== admin.email) {
        const existingEmail = await User.findOne({ where: { email: normalizedEmail } });
        if (existingEmail) {
            return next(new ApiError(400, 'البريد الإلكتروني هذا مسجل بالفعل لمستخدم آخر'));
        }
    }

    const updateData = {
        fullName: fullName !== undefined ? String(fullName).trim() : admin.fullName,
        email: normalizedEmail,
        phone: normalizedPhone,
        status
    };
    if (adminPreset !== undefined) updateData.adminPreset = adminPreset;
    if (Array.isArray(permissions)) updateData.permissions = permissions;
    if (permissionsExpiresAt !== undefined) {
        updateData.permissionsExpiresAt = permissionsExpiresAt ? new Date(permissionsExpiresAt) : null;
    }
    if (scopedCityIds !== undefined) {
        updateData.scopedCityIds = Array.isArray(scopedCityIds) && scopedCityIds.length > 0 ? scopedCityIds : null;
    }
    if (scopedCategoryIds !== undefined) {
        updateData.scopedCategoryIds = Array.isArray(scopedCategoryIds) && scopedCategoryIds.length > 0 ? scopedCategoryIds : null;
    }
    if (password && password.trim()) {
        // beforeSave hook hashes the password and updates passwordChangedAt
        updateData.password = password;
    }

    await admin.update(updateData);

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'تحديث مشرف',
        targetType: 'user',
        targetId: admin.id,
        details: `تم تحديث بيانات وصلاحيات المشرف "${admin.fullName}"`,
        severity: 'critical',
        metadata: { adminPreset: admin.adminPreset, permissions: admin.permissions },
        req
    });

    const adminResponse = admin.toJSON();
    delete adminResponse.password;

    res.status(200).json(new ApiResponse(200, adminResponse, 'تم تحديث بيانات المشرف بنجاح'));
});

// @desc    تحديث سريع لصلاحيات وقالب المشرف
// @route   PATCH /api/v1/admin/admins/:id/permissions
// @access  Private (Admin)
exports.updateAdminPermissions = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const { adminPreset, permissions, permissionsExpiresAt } = req.body;

    const admin = await User.findOne({ where: { id, role: 'admin' } });
    if (!admin) {
        return next(new ApiError(404, 'المشرف غير موجود'));
    }

    const isTargetSuper = !admin.permissions || (Array.isArray(admin.permissions) && admin.permissions.includes('*'));
    const isActorSuper = !req.user.permissions || (Array.isArray(req.user.permissions) && req.user.permissions.includes('*'));
    if (isTargetSuper && !isActorSuper) {
        return next(new ApiError(403, 'لا يمكن لغير المدير العام تعديل صلاحيات المدير العام'));
    }

    const { ROLE_PRESETS } = require('../../config/permissions');
    let nextPerms = Array.isArray(permissions) ? permissions : admin.permissions;
    if ((!Array.isArray(permissions) || permissions.length === 0) && adminPreset && ROLE_PRESETS[adminPreset]) {
        nextPerms = ROLE_PRESETS[adminPreset].permissions;
    }

    const permUpdate = {
        adminPreset: adminPreset || admin.adminPreset || 'custom',
        permissions: nextPerms
    };
    if (permissionsExpiresAt !== undefined) {
        permUpdate.permissionsExpiresAt = permissionsExpiresAt ? new Date(permissionsExpiresAt) : null;
    }
    await admin.update(permUpdate);

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'تعديل صلاحيات مشرف',
        targetType: 'user',
        targetId: admin.id,
        details: `تم تحديث صلاحيات المشرف "${admin.fullName}"`,
        severity: 'critical',
        metadata: { adminPreset: admin.adminPreset, permissions: nextPerms },
        req
    });

    const adminResponse = admin.toJSON();
    delete adminResponse.password;
    res.status(200).json(new ApiResponse(200, adminResponse, 'تم تحديث الصلاحيات بنجاح'));
});

// @desc    حذف مشرف
// @route   DELETE /api/v1/admin/admins/:id
// @access  Private (Admin)
exports.deleteAdmin = asyncHandler(async (req, res, next) => {
    const { id } = req.params;

    // منع الأدمن من حذف نفسه
    if (id === req.user.id) {
        return next(new ApiError(400, 'لا يمكنك حذف حسابك الشخصي'));
    }

    const admin = await User.findOne({ where: { id, role: 'admin' } });
    if (!admin) {
        return next(new ApiError(404, 'المشرف غير موجود'));
    }

    if (!admin.permissions || admin.permissions.includes('*')) {
        return next(new ApiError(400, 'لا يمكن حذف حساب المدير العام (Super Admin)'));
    }

    await admin.destroy();

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'حذف مشرف',
        targetType: 'user',
        targetId: id,
        details: `تم حذف المشرف "${admin.fullName}" (${admin.phone})`,
        severity: 'critical',
        req
    });

    res.status(200).json(new ApiResponse(200, null, 'تم حذف المشرف بنجاح'));
});

// ==========================================
// إدارة الإعلانات والبنرات
// ==========================================

// @desc    جلب جميع الإعلانات
// @route   GET /api/v1/admin/ads
// @access  Private (Admin)
exports.getAllAds = asyncHandler(async (req, res, next) => {
    const Ad = require('../ads/ad.model');
    const ads = await Ad.findAll({
        include: [{ model: Store, as: 'store', attributes: ['nameAr', 'nameEn'] }],
        order: [['createdAt', 'DESC']]
    });
    res.status(200).json(new ApiResponse(200, ads, 'تم جلب الإعلانات بنجاح'));
});

// @desc    إنشاء إعلان جديد (Admin)
// @route   POST /api/v1/admin/ads
// @access  Private (Admin)
exports.createAdminAd = asyncHandler(async (req, res, next) => {
    const Ad = require('../ads/ad.model');
    const { title, image, link, placement, categoryId, startDate, endDate, storeId, cost } = req.body;

    const ad = await Ad.create({
        storeId,
        title,
        image,
        link,
        placement,
        categoryId,
        startDate,
        endDate,
        cost: cost || 0.00,
        status: 'active'
    });

    await clearCache('cache:/api/v1/ads*');
    res.status(201).json(new ApiResponse(201, ad, 'تم إنشاء الإعلان بنجاح'));
});

// @desc    تعديل إعلان
// @route   PUT /api/v1/admin/ads/:id
// @access  Private (Admin)
exports.updateAdminAd = asyncHandler(async (req, res, next) => {
    const Ad = require('../ads/ad.model');
    const { id } = req.params;
    const ad = await Ad.findByPk(id);

    if (!ad) {
        return next(new ApiError(404, 'الإعلان غير موجود'));
    }

    await ad.update(req.body);
    await clearCache('cache:/api/v1/ads*');
    res.status(200).json(new ApiResponse(200, ad, 'تم تحديث الإعلان بنجاح'));
});

// @desc    حذف إعلان
// @route   DELETE /api/v1/admin/ads/:id
// @access  Private (Admin)
exports.deleteAdminAd = asyncHandler(async (req, res, next) => {
    const Ad = require('../ads/ad.model');
    const { id } = req.params;
    const ad = await Ad.findByPk(id);

    if (!ad) {
        return next(new ApiError(404, 'الإعلان غير موجود'));
    }

    await ad.destroy();
    await clearCache('cache:/api/v1/ads*');
    res.status(200).json(new ApiResponse(200, null, 'تم حذف الإعلان بنجاح'));
});

// ==========================================
// إدارة الكاش والنظام (System Control)
// ==========================================

// @desc    تفريغ ذاكرة التخزين المؤقت (Redis Cache)
// @route   POST /api/v1/admin/cache/clear
// @access  Private (Admin)
exports.clearSystemCache = asyncHandler(async (req, res, next) => {
    const { clearCache } = require('../../middleware/cache');
    const target = (req.body?.target || req.query?.target || 'all').toString();
    const patternMap = {
        all: 'cache:*',
        categories: 'cache:/api/v1/categories*',
        stores: 'cache:/api/v1/stores*',
        products: 'cache:/api/v1/products*',
        cities: 'cache:/api/v1/cities*',
        offers: 'cache:/api/v1/offers*',
        ads: 'cache:/api/v1/ads*',
        payments: 'cache:/api/v1/payment-methods*'
    };
    const pattern = patternMap[target] || patternMap.all;
    await clearCache(pattern);

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'تفريغ الكاش',
        targetType: 'system',
        targetId: null,
        details: `تم تفريغ ذاكرة التخزين المؤقت (Redis: ${target}) يدوياً من لوحة الإدارة`,
        req
    });

    res.status(200).json(new ApiResponse(200, { target, pattern }, `تم تفريغ كاش (${target}) بنجاح`));
});

// @desc    إبطال جميع جلسات المستخدم وإجباره على تسجيل الدخول (Force Logout)
// @route   POST /api/v1/admin/users/:id/force-logout
// @access  Private (Admin)
exports.forceLogoutUser = asyncHandler(async (req, res, next) => {
    const user = await User.findByPk(req.params.id);
    if (!user) {
        return next(new ApiError(404, 'المستخدم غير موجود'));
    }

    await user.update({ passwordChangedAt: new Date() });

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'إبطال الجلسات',
        targetType: 'user',
        targetId: user.id,
        details: `تم إبطال جميع الجلسات النشطة للمستخدم ${user.fullName} (${user.phone})`,
        severity: 'critical',
        req
    });

    res.status(200).json(new ApiResponse(200, null, `تم إبطال جلسات ${user.fullName} بنجاح`));
});

// ==========================================
// السجل المالي والعمولات والتسويات
// ==========================================

// @desc    جلب ملخص العمولات والتسويات المالية لجميع المتاجر
// @route   GET /api/v1/admin/ledger
// @access  Private (Admin)
exports.getFinancialLedger = asyncHandler(async (req, res, next) => {
    const stores = await Store.findAll({
        include: [{ model: User, as: 'owner', attributes: ['id', 'fullName', 'phone'] }],
        order: [['created_at', 'DESC']]
    });

    const deliveredOrders = await Order.findAll({
        where: { status: 'delivered' },
        attributes: ['storeId', 'totalAmount']
    });

    const salesByStore = new Map();
    const countByStore = new Map();
    for (const o of deliveredOrders) {
        salesByStore.set(o.storeId, (salesByStore.get(o.storeId) || 0) + parseFloat(o.totalAmount || 0));
        countByStore.set(o.storeId, (countByStore.get(o.storeId) || 0) + 1);
    }

    let platformGross = 0;
    let platformCommission = 0;
    let platformSettled = 0;

    const items = stores.map((s) => {
        const grossSales = Number((salesByStore.get(s.id) || 0).toFixed(2));
        const commissionRate = parseFloat(s.commissionRate || 0);
        const totalCommission = Number(((grossSales * commissionRate) / 100).toFixed(2));
        const settledCommission = parseFloat(s.settledCommission || 0);
        const dueCommission = Math.max(0, Number((totalCommission - settledCommission).toFixed(2)));
        const netEarnings = Number((grossSales - totalCommission).toFixed(2));

        platformGross += grossSales;
        platformCommission += totalCommission;
        platformSettled += settledCommission;

        return {
            storeId: s.id,
            storeName: s.nameAr,
            ownerName: s.owner?.fullName || 'غير معروف',
            ownerPhone: s.owner?.phone || '',
            deliveredOrdersCount: countByStore.get(s.id) || 0,
            grossSales,
            commissionRate,
            totalCommission,
            settledCommission,
            dueCommission,
            netEarnings
        };
    });

    res.status(200).json(new ApiResponse(200, {
        summary: {
            platformGross: Number(platformGross.toFixed(2)),
            platformCommission: Number(platformCommission.toFixed(2)),
            platformSettled: Number(platformSettled.toFixed(2)),
            platformDue: Math.max(0, Number((platformCommission - platformSettled).toFixed(2)))
        },
        stores: items
    }, 'تم جلب السجل المالي للمنصة بنجاح'));
});

// @desc    تسجيل تسوية عمولة لمتجر
// @route   POST /api/v1/admin/stores/:id/settle
// @access  Private (Admin)
exports.settleStoreCommission = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const { amount, note } = req.body;

    const store = await Store.findByPk(id);
    if (!store) {
        return next(new ApiError(404, 'المتجر غير موجود'));
    }

    const numericAmount = parseFloat(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
        return next(new ApiError(400, 'يرجى إدخال مبلغ تسوية صحيح أكبر من صفر'));
    }

    const nextSettled = Number((parseFloat(store.settledCommission || 0) + numericAmount).toFixed(2));
    await store.update({ settledCommission: nextSettled });

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'تسوية عمولة متجر',
        targetType: 'store',
        targetId: store.id,
        details: `تم تسجيل تسوية مالية بمبلغ ${numericAmount} ريال لمتجر "${store.nameAr}"${note ? ` - ${note}` : ''}`,
        severity: 'warning',
        metadata: { amount: numericAmount, settledCommission: nextSettled, note },
        req
    });

    res.status(200).json(new ApiResponse(200, store, 'تم تسجيل التسوية المالية بنجاح'));
});

// ==========================================
// صحة المتاجر (SLA)، الطلبات المتأخرة، ومعاينة المتجر
// ==========================================

// @desc    جلب مؤشر جودة وأداء المتاجر (SLA Health)
// @route   GET /api/v1/admin/stores/health
// @access  Private (Admin)
exports.getStoreHealthReport = asyncHandler(async (req, res, next) => {
    const { Op } = require('sequelize');

    // إلغاء التمييز المنتهي صلاحيته تلقائياً
    await Store.update(
        { isFeatured: false, featuredUntil: null },
        { where: { isFeatured: true, featuredUntil: { [Op.lt]: new Date() } } }
    );

    const stores = await Store.findAll({
        include: [{ model: User, as: 'owner', attributes: ['id', 'fullName', 'phone'] }],
        order: [['created_at', 'DESC']]
    });

    const orders = await Order.findAll({
        attributes: ['storeId', 'status', 'created_at']
    });

    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
    const statsMap = new Map();

    for (const o of orders) {
        if (!statsMap.has(o.storeId)) {
            statsMap.set(o.storeId, { total: 0, delivered: 0, cancelled: 0, overduePending: 0 });
        }
        const st = statsMap.get(o.storeId);
        st.total += 1;
        if (o.status === 'delivered' || o.status === 'completed') st.delivered += 1;
        if (o.status === 'cancelled') st.cancelled += 1;
        if (o.status === 'pending' && new Date(o.created_at) < fifteenMinsAgo) st.overduePending += 1;
    }

    const report = stores.map((s) => {
        const st = statsMap.get(s.id) || { total: 0, delivered: 0, cancelled: 0, overduePending: 0 };
        const cancellationRate = st.total > 0 ? Number(((st.cancelled / st.total) * 100).toFixed(1)) : 0;
        let score = 100 - Math.round(cancellationRate * 1.2) - st.overduePending * 8;
        if (score < 0) score = 0;
        if (score > 100) score = 100;

        let healthStatus = 'excellent';
        if (score < 60 || cancellationRate >= 30 || st.overduePending >= 3) {
            healthStatus = 'critical';
        } else if (score < 85 || cancellationRate >= 15 || st.overduePending >= 1) {
            healthStatus = 'warning';
        }

        return {
            storeId: s.id,
            storeName: s.nameAr,
            status: s.status,
            isFeatured: s.isFeatured,
            featuredUntil: s.featuredUntil,
            rating: parseFloat(s.rating || 5),
            ownerName: s.owner?.fullName || 'غير معروف',
            ownerPhone: s.owner?.phone || '',
            totalOrders: st.total,
            deliveredOrders: st.delivered,
            cancelledOrders: st.cancelled,
            overduePending: st.overduePending,
            cancellationRate,
            healthScore: score,
            healthStatus
        };
    });

    res.status(200).json(new ApiResponse(200, report, 'تم جلب مؤشرات صحة المتاجر بنجاح'));
});

// @desc    جلب الطلبات المتأخرة عن القبول (أكثر من 15 دقيقة في pending)
// @route   GET /api/v1/admin/orders/delayed
// @access  Private (Admin)
exports.getDelayedOrders = asyncHandler(async (req, res, next) => {
    const { Op } = require('sequelize');
    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);

    const delayed = await Order.findAll({
        where: {
            status: 'pending',
            created_at: { [Op.lt]: fifteenMinsAgo }
        },
        include: [
            { model: Store, as: 'store', attributes: ['id', 'nameAr', 'whatsappNumber'] },
            { model: User, as: 'user', attributes: ['id', 'fullName', 'phone'] }
        ],
        order: [['created_at', 'ASC']],
        limit: 50
    });

    res.status(200).json(new ApiResponse(200, delayed, 'تم جلب الطلبات المتأخرة بنجاح'));
});

// @desc    معاينة لوحة المتجر بوضع القراءة فقط لمدير النظام
// @route   GET /api/v1/admin/stores/:id/preview
// @access  Private (Admin)
exports.previewStoreAsAdmin = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const store = await Store.findByPk(id, {
        include: [{ model: User, as: 'owner', attributes: ['id', 'fullName', 'phone', 'email'] }]
    });

    if (!store) {
        return next(new ApiError(404, 'المتجر غير موجود'));
    }

    const [products, recentOrders] = await Promise.all([
        Product.findAll({
            where: { storeId: id },
            attributes: ['id', 'name', 'price', 'stock', 'status'],
            order: [['created_at', 'DESC']],
            limit: 50
        }),
        Order.findAll({
            where: { storeId: id },
            attributes: ['id', 'orderNumber', 'status', 'totalAmount', 'created_at'],
            order: [['created_at', 'DESC']],
            limit: 10
        })
    ]);

    const lowStockProducts = products.filter((p) => (p.stock ?? 0) <= 5);

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'معاينة متجر',
        targetType: 'store',
        targetId: store.id,
        details: `قام المشرف بمعاينة متجر "${store.nameAr}" في وضع القراءة فقط`,
        severity: 'info',
        req
    });

    res.status(200).json(new ApiResponse(200, {
        store,
        stats: {
            productsCount: products.length,
            lowStockCount: lowStockProducts.length,
            recentOrdersCount: recentOrders.length
        },
        lowStockProducts: lowStockProducts.slice(0, 10),
        recentOrders
    }, 'تم جلب معاينة المتجر بنجاح'));
});

// ==========================================
// التنبيهات الحية لمدير النظام والنسخ الاحتياطي
// ==========================================

// @desc    جلب التنبيهات الحية للإدارة (متاجر بانتظار المراجعة، طلبات متأخرة، تذاكر مفتوحة)
// @route   GET /api/v1/admin/alerts
// @access  Private (Admin)
exports.getAdminAlerts = asyncHandler(async (req, res, next) => {
    const { Op } = require('sequelize');
    const Ticket = require('../tickets/ticket.model');
    const PasswordResetRequest = require('../auth/passwordResetRequest.model');
    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);

    const [pendingStoresCount, delayedOrdersCount, openTicketsCount, pendingResetsCount, pendingReceiptsCount] = await Promise.all([
        Store.count({ where: { status: 'pending' } }),
        Order.count({ where: { status: 'pending', created_at: { [Op.lt]: fifteenMinsAgo } } }),
        Ticket.count({ where: { status: { [Op.in]: ['open', 'in_progress'] } } }).catch(() => 0),
        PasswordResetRequest.count({ where: { status: 'pending' } }).catch(() => 0),
        Order.count({ where: { paymentStatus: 'pending_verification' } }).catch(() => 0)
    ]);

    const items = [];
    if (pendingReceiptsCount > 0) {
        items.push({
            id: 'pending_receipts',
            title: `${pendingReceiptsCount} إيصال تحويل بانتظار المراجعة`,
            route: '/orders?paymentStatus=pending_verification',
            severity: 'warning'
        });
    }
    if (pendingStoresCount > 0) {
        items.push({
            id: 'pending_stores',
            title: `${pendingStoresCount} متجر بانتظار الموافقة`,
            route: '/merchants',
            severity: 'warning'
        });
    }
    if (delayedOrdersCount > 0) {
        items.push({
            id: 'delayed_orders',
            title: `${delayedOrdersCount} طلب متأخر (> 15 دقيقة)`,
            route: '/merchants',
            severity: 'danger'
        });
    }
    if (openTicketsCount > 0) {
        items.push({
            id: 'open_tickets',
            title: `${openTicketsCount} تذكرة دعم فني مفتوحة`,
            route: '/tickets',
            severity: 'info'
        });
    }
    if (pendingResetsCount > 0) {
        items.push({
            id: 'pending_password_resets',
            title: `${pendingResetsCount} طلب استعادة كلمة مرور (هاتف)`,
            route: '/tickets',
            severity: 'warning'
        });
    }

    res.status(200).json(new ApiResponse(200, {
        totalAlerts: pendingReceiptsCount + pendingStoresCount + delayedOrdersCount + openTicketsCount + pendingResetsCount,
        pendingReceiptsCount,
        pendingStoresCount,
        delayedOrdersCount,
        openTicketsCount,
        pendingResetsCount,
        items
    }, 'تم جلب التنبيهات بنجاح'));
});

// @desc    جلب طلبات استعادة كلمة المرور اليدوية (للمسجلين بالهاتف فقط)
// @route   GET /api/v1/admin/password-resets
// @access  Private (Admin)
exports.getPasswordResetRequests = asyncHandler(async (req, res, next) => {
    const PasswordResetRequest = require('../auth/passwordResetRequest.model');
    const list = await PasswordResetRequest.findAll({
        order: [['createdAt', 'DESC']],
        limit: 100
    });
    res.status(200).json(new ApiResponse(200, list, 'تم جلب طلبات استعادة كلمة المرور بنجاح'));
});

// @desc    معالجة طلب استعادة كلمة مرور وتعيين كلمة مرور جديدة للمستخدم
// @route   POST /api/v1/admin/password-resets/:id/resolve
// @access  Private (Admin)
exports.resolvePasswordResetRequest = asyncHandler(async (req, res, next) => {
    const PasswordResetRequest = require('../auth/passwordResetRequest.model');
    const request = await PasswordResetRequest.findByPk(req.params.id);
    if (!request) {
        return next(new ApiError(404, 'الطلب غير موجود'));
    }

    const { newPassword, adminNote, action } = req.body;
    if (action === 'dismiss') {
        await request.update({
            status: 'dismissed',
            adminNote: adminNote || 'تم إغلاق الطلب',
            resolvedBy: req.user.id,
            resolvedAt: new Date()
        });
        return res.status(200).json(new ApiResponse(200, request, 'تم إغلاق الطلب'));
    }

    if (!newPassword || String(newPassword).length < 6) {
        return next(new ApiError(400, 'يرجى إدخال كلمة مرور مؤقتة من 6 أحرف على الأقل'));
    }

    const user = await User.scope('withPassword').findByPk(request.userId);
    if (!user) {
        return next(new ApiError(404, 'المستخدم غير موجود'));
    }

    user.password = newPassword;
    await user.save();

    await request.update({
        status: 'resolved',
        adminNote: adminNote || 'تم تعيين كلمة مرور مؤقتة والتواصل مع المستخدم',
        resolvedBy: req.user.id,
        resolvedAt: new Date()
    });

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'تعيين كلمة مرور يدوية',
        targetType: 'user',
        targetId: user.id,
        details: `تمت معالجة طلب استعادة كلمة المرور للمستخدم ${user.fullName} (${user.phone})`,
        severity: 'warning',
        req
    });

    res.status(200).json(new ApiResponse(200, request, 'تم تعيين كلمة المرور الجديدة وحل الطلب بنجاح'));
});

// @desc    تصدير نسخة احتياطية JSON لبيانات المنصة الأساسية
// @route   GET /api/v1/admin/backup/export
// @access  Private (Admin)
exports.exportPlatformBackup = asyncHandler(async (req, res, next) => {
    const Category = require('../categories/category.model');
    const City = require('../cities/city.model');
    const SubscriptionPlan = require('../subscriptions/plan.model');
    const Setting = require('../settings/setting.model');

    const [stores, categories, cities, plans, settings] = await Promise.all([
        Store.findAll({ attributes: { exclude: ['logo', 'cover'] } }),
        Category.findAll(),
        City.findAll(),
        SubscriptionPlan.findAll(),
        Setting.findAll()
    ]);

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'تصدير نسخة احتياطية',
        targetType: 'system',
        targetId: null,
        details: 'قام المدير بتصدير نسخة احتياطية JSON لبيانات المنصة الأساسية',
        severity: 'warning',
        req
    });

    res.status(200).json(new ApiResponse(200, {
        exportedAt: new Date().toISOString(),
        counts: {
            stores: stores.length,
            categories: categories.length,
            cities: cities.length,
            plans: plans.length,
            settings: settings.length
        },
        data: { stores, categories, cities, plans, settings }
    }, 'تم تصدير النسخة الاحتياطية بنجاح'));
});

// @desc    تقارير مفصلة حسب النطاق الزمني والمدينة ووسيلة الدفع
// @route   GET /api/v1/admin/reports/overview
// @access  Private (Admin)
exports.getReportsOverview = asyncHandler(async (req, res, next) => {
    const { Op } = require('sequelize');
    const City = require('../cities/city.model');
    const Category = require('../categories/category.model');

    const { from, to, cityId, paymentMethod } = req.query;
    const toDate = to ? new Date(`${to}T23:59:59.999Z`) : new Date();
    const fromDate = from
        ? new Date(`${from}T00:00:00.000Z`)
        : new Date(Date.now() - 29 * 24 * 60 * 60 * 1000);

    const whereClause = {
        created_at: { [Op.between]: [fromDate, toDate] }
    };
    if (paymentMethod && paymentMethod !== 'all') {
        whereClause.paymentMethod = paymentMethod;
    }

    const storeWhere = {};
    if (cityId && cityId !== 'all') {
        storeWhere.cityId = cityId;
    }

    const [orders, cities] = await Promise.all([
        Order.findAll({
            where: whereClause,
            include: [
                {
                    model: Store,
                    as: 'store',
                    attributes: ['id', 'nameAr', 'cityId', 'categoryId', 'commissionRate'],
                    ...(Object.keys(storeWhere).length > 0 ? { where: storeWhere, required: true } : {}),
                    include: [
                        { model: City, as: 'city', attributes: ['id', 'nameAr'] },
                        { model: Category, as: 'category', attributes: ['id', 'nameAr'] }
                    ]
                },
                { model: User, as: 'user', attributes: ['fullName', 'phone'] }
            ],
            order: [['created_at', 'DESC']],
            limit: 5000
        }),
        City.findAll({ attributes: ['id', 'nameAr'], order: [['nameAr', 'ASC']] })
    ]);

    let grossSales = 0;
    let electronicSales = 0;
    let codSales = 0;
    let verifiedReceiptsSales = 0;
    let deliveredOrders = 0;
    let cancelledOrders = 0;
    let pendingReceiptsCount = 0;

    const dailyMap = {};
    const cityMap = {};
    const categoryMap = {};
    const paymentMap = {};
    const storeMap = {};

    for (const order of orders) {
        const amount = parseFloat(order.totalAmount || 0);
        const isCancelled = order.status === 'cancelled';
        if (order.status === 'delivered') deliveredOrders += 1;
        if (isCancelled) cancelledOrders += 1;
        if (order.paymentStatus === 'pending_verification') pendingReceiptsCount += 1;

        const createdDate = new Date(order.createdAt || order.created_at);
        const dateKey = !Number.isNaN(createdDate.getTime())
            ? createdDate.toISOString().slice(0, 10)
            : 'unknown';

        if (!dailyMap[dateKey]) {
            dailyMap[dateKey] = { date: dateKey, orders: 0, sales: 0, electronicSales: 0, codSales: 0 };
        }
        dailyMap[dateKey].orders += 1;

        if (!isCancelled) {
            grossSales += amount;
            dailyMap[dateKey].sales += amount;
            if (order.paymentMethod === 'whatsapp_transfer') {
                electronicSales += amount;
                dailyMap[dateKey].electronicSales += amount;
                if (order.paymentStatus === 'verified') {
                    verifiedReceiptsSales += amount;
                }
            } else {
                codSales += amount;
                dailyMap[dateKey].codSales += amount;
            }
        }

        const cId = order.store?.city?.id || order.store?.cityId || 'unspecified';
        const cName = order.store?.city?.nameAr || 'غير محدد';
        if (!cityMap[cId]) cityMap[cId] = { cityId: cId, cityName: cName, ordersCount: 0, revenue: 0 };
        cityMap[cId].ordersCount += 1;
        if (!isCancelled) cityMap[cId].revenue += amount;

        const catId = order.store?.category?.id || order.store?.categoryId || 'unspecified';
        const catName = order.store?.category?.nameAr || 'أخرى';
        if (!categoryMap[catId]) categoryMap[catId] = { categoryId: catId, categoryName: catName, ordersCount: 0, revenue: 0 };
        categoryMap[catId].ordersCount += 1;
        if (!isCancelled) categoryMap[catId].revenue += amount;

        const pmName = order.paymentMethodName
            || (order.paymentMethod === 'whatsapp_transfer' ? 'تحويل إلكتروني / محفظة' : 'الدفع عند الاستلام');
        if (!paymentMap[pmName]) paymentMap[pmName] = { methodName: pmName, ordersCount: 0, revenue: 0 };
        paymentMap[pmName].ordersCount += 1;
        if (!isCancelled) paymentMap[pmName].revenue += amount;

        const sId = order.store?.id || order.storeId;
        if (sId) {
            const sName = order.store?.nameAr || 'متجر';
            const rate = parseFloat(order.store?.commissionRate || 0);
            if (!storeMap[sId]) {
                storeMap[sId] = { storeId: sId, storeName: sName, ordersCount: 0, revenue: 0, commissionEstimated: 0 };
            }
            storeMap[sId].ordersCount += 1;
            if (!isCancelled) {
                storeMap[sId].revenue += amount;
                storeMap[sId].commissionEstimated += (amount * rate) / 100;
            }
        }
    }

    const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
    const dailySeries = Object.values(dailyMap)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((d) => ({
            ...d,
            sales: round(d.sales),
            electronicSales: round(d.electronicSales),
            codSales: round(d.codSales)
        }));

    const byCity = Object.values(cityMap)
        .map((c) => ({ ...c, revenue: round(c.revenue) }))
        .sort((a, b) => b.revenue - a.revenue);

    const byCategory = Object.values(categoryMap)
        .map((c) => ({ ...c, revenue: round(c.revenue) }))
        .sort((a, b) => b.revenue - a.revenue);

    const byPaymentMethod = Object.values(paymentMap)
        .map((p) => ({ ...p, revenue: round(p.revenue) }))
        .sort((a, b) => b.revenue - a.revenue);

    const topStores = Object.values(storeMap)
        .map((s) => ({
            ...s,
            revenue: round(s.revenue),
            commissionEstimated: round(s.commissionEstimated)
        }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10);

    const exportRows = orders.slice(0, 1000).map((o) => ({
        orderNumber: o.orderNumber,
        storeName: o.store?.nameAr || '-',
        cityName: o.store?.city?.nameAr || '-',
        customerName: o.user?.fullName || '-',
        paymentMethod: o.paymentMethodName || o.paymentMethod,
        paymentStatus: o.paymentStatus,
        status: o.status,
        totalAmount: o.totalAmount,
        createdAt: o.createdAt || o.created_at
    }));

    res.status(200).json(new ApiResponse(200, {
        range: { from: fromDate.toISOString().slice(0, 10), to: toDate.toISOString().slice(0, 10) },
        cities,
        summary: {
            totalOrders: orders.length,
            deliveredOrders,
            cancelledOrders,
            pendingReceiptsCount,
            grossSales: round(grossSales),
            electronicSales: round(electronicSales),
            codSales: round(codSales),
            verifiedReceiptsSales: round(verifiedReceiptsSales)
        },
        dailySeries,
        byCity,
        byCategory,
        byPaymentMethod,
        topStores,
        exportRows
    }, 'تم تجهيز التقارير المتقدمة بنجاح'));
});

// @desc    فحص حالة الخادم وقاعدة البيانات والكاش (System Health Monitor)
// @route   GET /api/v1/admin/system/health
// @access  Private (Admin)
exports.getSystemHealth = asyncHandler(async (req, res, next) => {
    const sequelize = require('../../config/database');
    const redisClient = require('../../config/redis');
    const { isCloudinaryConfigured } = require('../../utils/cloudinary');

    let dbStatus = 'disconnected';
    let dbLatencyMs = null;
    try {
        const t0 = Date.now();
        await sequelize.authenticate();
        dbLatencyMs = Date.now() - t0;
        dbStatus = 'connected';
    } catch (_) {
        dbStatus = 'error';
    }

    let redisStatus = redisClient?.isOpen ? 'connected' : 'disconnected';
    let cachedKeysCount = 0;
    if (redisClient?.isOpen && typeof redisClient.scanIterator === 'function') {
        try {
            for await (const _key of redisClient.scanIterator({ MATCH: 'cache:*', COUNT: 200 })) {
                cachedKeysCount += 1;
                if (cachedKeysCount >= 5000) break;
            }
        } catch (_) {}
    }

    const mem = process.memoryUsage();
    const { isFcmEnabled } = require('../../services/fcm.service');
    const { getConnectedCount } = require('../../services/realtime.service');
    res.status(200).json(new ApiResponse(200, {
        status: dbStatus === 'connected' ? 'healthy' : 'degraded',
        environment: process.env.NODE_ENV || 'development',
        nodeVersion: process.version,
        uptimeSeconds: Math.floor(process.uptime()),
        memoryRssMb: Math.round(mem.rss / (1024 * 1024)),
        memoryHeapMb: Math.round(mem.heapUsed / (1024 * 1024)),
        database: {
            dialect: sequelize.getDialect(),
            status: dbStatus,
            latencyMs: dbLatencyMs
        },
        redis: {
            status: redisStatus,
            cachedKeysCount
        },
        storage: {
            mode: isCloudinaryConfigured() ? 'cloudinary_webp' : 'local_disk'
        },
        realtime: {
            socketConnections: getConnectedCount(),
            fcmConfigured: isFcmEnabled()
        }
    }, 'تم فحص حالة النظام بنجاح'));
});
