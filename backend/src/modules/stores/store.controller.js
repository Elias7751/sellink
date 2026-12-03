const Store = require('./store.model');
const User = require('../users/user.model');
const Category = require('../categories/category.model');
const City = require('../cities/city.model');
const Area = require('../cities/area.model');
const ApiError = require('../../utils/ApiError');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { clearCache } = require('../../middleware/cache');
const { getPagination, getPagingData } = require('../../utils/pagination');

// دالة مساعدة لتحويل النص إلى slug
const slugify = (text) => {
    return text
        .toString()
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^\w\u0621-\u064A-]+/g, '')
        .replace(/--+/g, '-');
};

// @desc    طلب إنشاء متجر جديد
// @route   POST /api/v1/stores
// @access  Private (Store Owner)
exports.createStore = asyncHandler(async (req, res, next) => {
    const {
        nameAr,
        nameEn,
        description,
        logo,
        cover,
        whatsappNumber,
        latitude,
        longitude,
        streetAddress,
        workingHours,
        deliveryPolicy,
        socialLinks,
        minOrderAmount,
        deliveryFee,
        categoryId,
        cityId,
        areaId
    } = req.body;

    // التحقق من أن المستخدم هو صاحب متجر (store_owner) أو مسؤول (admin)
    if (req.user.role !== 'store_owner' && req.user.role !== 'admin') {
        return next(new ApiError(403, 'يجب أن يكون حسابك بصلاحية صاحب متجر لإنشاء متجر'));
    }

    const slug = slugify(nameEn) || `store-${Date.now()}`;

    // التحقق من عدم تكرار الرابط المخصص (slug)
    const existingStore = await Store.findOne({ where: { slug } });
    if (existingStore) {
        return next(new ApiError(400, 'اسم المتجر باللغة الإنجليزية مستخدم بالفعل، يرجى اختيار اسم آخر'));
    }

    // التحقق من وجود التصنيف
    let category;
    if (categoryId) {
        category = await Category.findByPk(categoryId);
    } else {
        // جلب أول تصنيف متاح كافتراضي
        category = await Category.findOne();
        if (!category) {
            // إنشاء تصنيف افتراضي إذا لم يوجد أي تصنيف
            category = await Category.create({
                nameAr: 'عام',
                nameEn: 'General',
                slug: 'general',
                icon: 'store'
            });
        }
    }

    if (!category) {
        return next(new ApiError(404, 'التصنيف المحدد غير موجود'));
    }

    if (cityId) {
        const city = await City.findByPk(cityId);
        if (!city) {
            return next(new ApiError(404, 'المدينة المحددة غير موجودة'));
        }
    }

    if (areaId) {
        const area = await Area.findByPk(areaId);
        if (!area) {
            return next(new ApiError(404, 'المنطقة المحددة غير موجودة'));
        }
    }

    const Setting = require('../settings/setting.model');
    const platformFlags = await Setting.findAll({
        where: { key: ['autoApproveStores', 'defaultStoreMaxProducts', 'defaultStoreCommissionRate'] }
    });
    const flagsMap = Object.fromEntries(platformFlags.map((s) => [s.key, s.value]));
    const autoApprove = flagsMap.autoApproveStores === 'true';
    const defaultMaxProducts = flagsMap.defaultStoreMaxProducts ? parseInt(flagsMap.defaultStoreMaxProducts, 10) : 100;
    const defaultCommissionRate = flagsMap.defaultStoreCommissionRate ? parseFloat(flagsMap.defaultStoreCommissionRate) : 0.00;

    const store = await Store.create({
        nameAr,
        nameEn,
        slug,
        description,
        logo,
        cover,
        whatsappNumber,
        latitude,
        longitude,
        streetAddress,
        workingHours,
        deliveryPolicy,
        socialLinks,
        minOrderAmount: minOrderAmount || 0.00,
        deliveryFee: deliveryFee || 0.00,
        maxProducts: Number.isNaN(defaultMaxProducts) ? 100 : defaultMaxProducts,
        commissionRate: Number.isNaN(defaultCommissionRate) ? 0.00 : defaultCommissionRate,
        ownerId: req.user.id,
        categoryId: category.id,
        cityId,
        areaId,
        isFeatured: false,
        status: (req.user.role === 'admin' || autoApprove) ? 'active' : 'pending'
    });

    const { logAction } = require('../auditLogs/auditLog.service');
    await logAction({
        userId: req.user.id,
        action: 'إنشاء متجر',
        targetType: 'store',
        targetId: store.id,
        details: `تم إنشاء متجر جديد باسم "${store.nameAr}" (حالة: ${store.status})`,
        req
    });

    // مسح الكاش
    await clearCache('cache:/api/v1/stores*');

    res.status(201).json(
        new ApiResponse(201, store, req.user.role === 'admin' ? 'تم إنشاء وتفعيل المتجر بنجاح' : 'تم تقديم طلب إنشاء المتجر بنجاح وبانتظار مراجعة الإدارة')
    );
});

// @desc    جلب كل المتاجر النشطة (مع فلترة وبحث)
// @route   GET /api/v1/stores
// @access  Public
exports.getStores = asyncHandler(async (req, res, next) => {
    const { categoryId, cityId, search, isFeatured, id } = req.query;
    const { Op } = require('sequelize');

    const whereClause = { status: 'active' };

    if (id) {
        whereClause.id = id;
    }
    if (categoryId) {
        whereClause.categoryId = categoryId;
    }
    if (isFeatured) {
        whereClause.isFeatured = isFeatured === 'true';
    }

    if (cityId) {
        whereClause.cityId = cityId;
    }

    if (search) {
        whereClause[Op.or] = [
            { nameAr: { [Op.like]: `%${search}%` } },
            { nameEn: { [Op.like]: `%${search}%` } },
            { description: { [Op.like]: `%${search}%` } }
        ];
    }

    const { page, limit } = req.query;
    if (page || limit) {
        const { limit: qLimit, offset } = getPagination(page, limit || 20);
        const data = await Store.findAndCountAll({
            where: whereClause,
            order: [['created_at', 'DESC']],
            limit: qLimit,
            offset,
            distinct: true,
            include: [
                { model: Category, as: 'category', attributes: ['nameAr', 'nameEn'] },
                { model: City, as: 'city', attributes: ['nameAr', 'nameEn'] },
                { model: Area, as: 'area', attributes: ['nameAr', 'nameEn', 'deliveryFee'] }
            ]
        });
        return res.status(200).json(new ApiResponse(200, getPagingData(data, page, qLimit), 'تم جلب المتاجر بنجاح'));
    }

    const stores = await Store.findAll({
        where: whereClause,
        order: [['created_at', 'DESC']],
        limit: 100, // حماية السيرفر
        include: [
            { model: Category, as: 'category', attributes: ['nameAr', 'nameEn'] },
            { model: City, as: 'city', attributes: ['nameAr', 'nameEn'] },
            { model: Area, as: 'area', attributes: ['nameAr', 'nameEn', 'deliveryFee'] }
        ]
    });

    res.status(200).json(new ApiResponse(200, stores, 'تم جلب المتاجر بنجاح'));
});

// @desc    جلب متجر بالرابط المخصص (slug)
// @route   GET /api/v1/stores/:slug
// @access  Public
exports.getStoreBySlug = asyncHandler(async (req, res, next) => {
    const { slug } = req.params;

    const store = await Store.findOne({
        where: { slug, status: 'active' },
        include: [
            { model: Category, as: 'category', attributes: ['nameAr', 'nameEn'] },
            { model: City, as: 'city', attributes: ['nameAr', 'nameEn'] },
            { model: Area, as: 'area', attributes: ['nameAr', 'nameEn', 'deliveryFee'] },
            { model: User, as: 'owner', attributes: ['fullName', 'phone'] }
        ]
    });

    if (!store) {
        return next(new ApiError(404, 'المتجر غير موجود أو غير مفعل حالياً'));
    }

    res.status(200).json(new ApiResponse(200, store, 'تم جلب بيانات المتجر بنجاح'));
});

// @desc    تعديل بيانات المتجر
// @route   PUT /api/v1/stores/:id
// @access  Private (Store Owner / Admin)
exports.updateStore = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const store = await Store.findByPk(id);

    if (!store) {
        return next(new ApiError(404, 'المتجر غير موجود'));
    }

    // التحقق من الصلاحية (يجب أن يكون المالك أو المسؤول)
    if (store.ownerId !== req.user.id && req.user.role !== 'admin') {
        return next(new ApiError(403, 'غير مصرح لك بتعديل بيانات هذا المتجر'));
    }

    const safeBody = { ...req.body };
    if (req.user.role !== 'admin') {
        delete safeBody.ownerId;
        delete safeBody.status;
        delete safeBody.isFeatured;
        delete safeBody.capabilities;
        delete safeBody.maxProducts;
        delete safeBody.commissionRate;
        delete safeBody.settledCommission;
        delete safeBody.adminNotes;
    }

    const updatedStore = await store.update(safeBody);

    // مسح الكاش
    await clearCache('cache:/api/v1/stores*');

    res.status(200).json(new ApiResponse(200, updatedStore, 'تم تحديث بيانات المتجر بنجاح'));
});

// @desc    جلب متجر التاجر المسجل حالياً
// @route   GET /api/v1/stores/my-store
// @access  Private (Store Owner)
exports.getMyStore = asyncHandler(async (req, res, next) => {
    const whereClause = req.user.role === 'store_driver' && req.user.parentStoreId
        ? { id: req.user.parentStoreId }
        : { ownerId: req.user.id };

    const store = await Store.findOne({
        where: whereClause,
        include: [
            { model: Category, as: 'category', attributes: ['nameAr', 'nameEn'] },
            { model: City, as: 'city', attributes: ['nameAr', 'nameEn'] },
            { model: Area, as: 'area', attributes: ['nameAr', 'nameEn', 'deliveryFee'] }
        ]
    });

    if (!store) {
        return next(new ApiError(404, 'لم يتم العثور على متجر مرتبط بحسابك'));
    }

    res.status(200).json(new ApiResponse(200, store, 'تم جلب بيانات متجرك بنجاح'));
});

// @desc    تعديل بيانات متجر التاجر المسجل حالياً
// @route   PUT /api/v1/stores/my-store
// @access  Private (Store Owner)
exports.updateMyStore = asyncHandler(async (req, res, next) => {
    const store = await Store.findOne({ where: { ownerId: req.user.id } });
    if (!store) {
        return next(new ApiError(404, 'لم يتم العثور على متجر مرتبط بحسابك'));
    }

    const safeBody = { ...req.body };
    delete safeBody.status;
    delete safeBody.isFeatured;
    delete safeBody.capabilities;
    delete safeBody.maxProducts;
    delete safeBody.commissionRate;
    delete safeBody.settledCommission;
    delete safeBody.adminNotes;

    const updatedStore = await store.update(safeBody);

    // مسح الكاش
    await clearCache('cache:/api/v1/stores*');

    res.status(200).json(new ApiResponse(200, updatedStore, 'تم تحديث بيانات المتجر بنجاح'));
});

// @desc    تفعيل أو إيقاف وضع الإغلاق المؤقت للمتجر
// @route   PUT /api/v1/stores/my-store/availability
// @access  Private (Store Owner)
exports.toggleAvailability = asyncHandler(async (req, res, next) => {
    const store = await Store.findOne({ where: { ownerId: req.user.id } });
    if (!store) {
        return next(new ApiError(404, 'لم يتم العثور على متجر مرتبط بحسابك'));
    }

    const { isTemporarilyClosed, closureMessage } = req.body;
    const nextClosed = typeof isTemporarilyClosed === 'boolean' ? isTemporarilyClosed : !store.isTemporarilyClosed;

    await store.update({
        isTemporarilyClosed: nextClosed,
        closureMessage: closureMessage !== undefined ? closureMessage : store.closureMessage
    });

    await clearCache('cache:/api/v1/stores*');

    res.status(200).json(
        new ApiResponse(200, store, nextClosed ? 'تم تفعيل وضع الإغلاق المؤقت للمتجر' : 'تم إعادة فتح المتجر لاستقبال الطلبات')
    );
});

// @desc    جلب السجل المالي والعمولات لمتجر التاجر
// @route   GET /api/v1/stores/my-store/ledger
// @access  Private (Store Owner)
exports.getMyStoreLedger = asyncHandler(async (req, res, next) => {
    const Order = require('../orders/order.model');
    const store = await Store.findOne({ where: { ownerId: req.user.id } });
    if (!store) {
        return next(new ApiError(404, 'لم يتم العثور على متجر مرتبط بحسابك'));
    }

    const deliveredOrders = await Order.findAll({
        where: { storeId: store.id, status: 'delivered' },
        attributes: ['id', 'orderNumber', 'subTotal', 'deliveryFee', 'discount', 'totalAmount', 'created_at'],
        order: [['created_at', 'DESC']],
        limit: 50
    });

    const commissionRate = parseFloat(store.commissionRate || 0);
    const settledCommission = parseFloat(store.settledCommission || 0);
    const grossSales = deliveredOrders.reduce((sum, o) => sum + parseFloat(o.totalAmount || 0), 0);
    const totalCommission = Number(((grossSales * commissionRate) / 100).toFixed(2));
    const dueCommission = Math.max(0, Number((totalCommission - settledCommission).toFixed(2)));
    const netEarnings = Number((grossSales - totalCommission).toFixed(2));

    res.status(200).json(new ApiResponse(200, {
        storeId: store.id,
        storeName: store.nameAr,
        commissionRate,
        deliveredOrdersCount: deliveredOrders.length,
        grossSales: Number(grossSales.toFixed(2)),
        totalCommission,
        settledCommission,
        dueCommission,
        netEarnings,
        recentOrders: deliveredOrders
    }, 'تم جلب السجل المالي للمتجر بنجاح'));
});

// ==========================================
// إدارة مناديب التوصيل التابعين للمتجر
// ==========================================

// @desc    جلب قائمة مناديب المتجر
// @route   GET /api/v1/stores/my-store/drivers
// @access  Private (Store Owner)
exports.getStoreDrivers = asyncHandler(async (req, res, next) => {
    const store = await Store.findOne({ where: { ownerId: req.user.id } });
    if (!store) {
        return next(new ApiError(404, 'لم يتم العثور على متجر مرتبط بحسابك'));
    }

    const drivers = await User.findAll({
        where: { role: 'store_driver', parentStoreId: store.id },
        attributes: { exclude: ['password'] },
        order: [['created_at', 'DESC']]
    });

    res.status(200).json(new ApiResponse(200, drivers, 'تم جلب مناديب المتجر بنجاح'));
});

// @desc    إنشاء حساب مندوب توصيل تابع للمتجر مع صلاحياته
// @route   POST /api/v1/stores/my-store/drivers
// @access  Private (Store Owner)
exports.createStoreDriver = asyncHandler(async (req, res, next) => {
    const store = await Store.findOne({ where: { ownerId: req.user.id } });
    if (!store) {
        return next(new ApiError(404, 'لم يتم العثور على متجر مرتبط بحسابك'));
    }

    const { fullName, phone, password, permissions } = req.body;
    if (!fullName || !phone || !password) {
        return next(new ApiError(400, 'يرجى إدخال الاسم ورقم الهاتف وكلمة المرور'));
    }

    const existing = await User.findOne({ where: { phone } });
    if (existing) {
        return next(new ApiError(400, 'رقم الهاتف هذا مسجل بالفعل'));
    }

    const defaultDriverPerms = [
        'orders.view_assigned',
        'orders.pickup',
        'orders.deliver',
        'orders.view_map',
        'orders.call_customer'
    ];

    const driver = await User.create({
        fullName,
        phone,
        password,
        role: 'store_driver',
        parentStoreId: store.id,
        status: 'active',
        permissions: Array.isArray(permissions) && permissions.length > 0 ? permissions : defaultDriverPerms
    });

    const driverJson = driver.toJSON();
    delete driverJson.password;

    res.status(201).json(new ApiResponse(201, driverJson, 'تم إنشاء حساب المندوب بنجاح'));
});

// @desc    تعديل صلاحيات أو حالة مندوب التوصيل
// @route   PUT /api/v1/stores/my-store/drivers/:driverId
// @access  Private (Store Owner)
exports.updateStoreDriver = asyncHandler(async (req, res, next) => {
    const store = await Store.findOne({ where: { ownerId: req.user.id } });
    if (!store) {
        return next(new ApiError(404, 'لم يتم العثور على متجر مرتبط بحسابك'));
    }

    const driver = await User.findOne({
        where: { id: req.params.driverId, role: 'store_driver', parentStoreId: store.id }
    });
    if (!driver) {
        return next(new ApiError(404, 'المندوب غير موجود'));
    }

    const { fullName, status, permissions, password } = req.body;
    const updateData = {};
    if (fullName) updateData.fullName = fullName;
    if (status && ['active', 'blocked'].includes(status)) updateData.status = status;
    if (Array.isArray(permissions)) updateData.permissions = permissions;
    if (password && password.trim()) updateData.password = password;

    await driver.update(updateData);
    const driverJson = driver.toJSON();
    delete driverJson.password;

    res.status(200).json(new ApiResponse(200, driverJson, 'تم تحديث بيانات وصلاحيات المندوب بنجاح'));
});

// @desc    حذف حساب مندوب توصيل
// @route   DELETE /api/v1/stores/my-store/drivers/:driverId
// @access  Private (Store Owner)
exports.deleteStoreDriver = asyncHandler(async (req, res, next) => {
    const store = await Store.findOne({ where: { ownerId: req.user.id } });
    if (!store) {
        return next(new ApiError(404, 'لم يتم العثور على متجر مرتبط بحسابك'));
    }

    const driver = await User.findOne({
        where: { id: req.params.driverId, role: 'store_driver', parentStoreId: store.id }
    });
    if (!driver) {
        return next(new ApiError(404, 'المندوب غير موجود'));
    }

    await driver.destroy();
    res.status(200).json(new ApiResponse(200, null, 'تم حذف المندوب بنجاح'));
});
