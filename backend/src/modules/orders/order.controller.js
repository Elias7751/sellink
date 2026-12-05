const sequelize = require('../../config/database');
const Order = require('./order.model');
const OrderItem = require('./orderItem.model');
const Cart = require('./cart.model');
const CartItem = require('./cartItem.model');
const Product = require('../products/product.model');
const ProductVariant = require('../products/variant.model');
const Store = require('../stores/store.model');
const Coupon = require('../coupons/coupon.model');
const ApiError = require('../../utils/ApiError');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { getPagination, getPagingData } = require('../../utils/pagination');
const { dispatchOrderRealtime } = require('../../services/realtime.service');

// @desc    إنشاء طلب جديد من السلة
// @route   POST /api/v1/orders
// @access  Private (Customer)
exports.createOrder = asyncHandler(async (req, res, next) => {
    const {
        deliveryAddress,
        paymentMethod,
        paymentMethodId,
        paymentMethodName,
        paymentReceiptUrl,
        paymentReference,
        notes,
        couponCode
    } = req.body;
    const userId = req.user.id;

    // جلب السلة
    const cart = await Cart.findOne({
        where: { userId },
        include: [
            {
                model: CartItem,
                as: 'items',
                include: [
                    { model: Product, as: 'product' },
                    { model: ProductVariant, as: 'variant' }
                ]
            }
        ]
    });

    if (!cart || !cart.items || cart.items.length === 0) {
        return next(new ApiError(400, 'السلة فارغة'));
    }

    // جلب المتجر لمعرفة رسوم التوصيل والحد الأدنى للطلب وصلاحيات الاستقبال
    const store = await Store.findByPk(cart.storeId);
    if (!store || store.status !== 'active') {
        return next(new ApiError(400, 'هذا المتجر غير متاح حالياً لاستقبال الطلبات'));
    }
    if (store.isTemporarilyClosed) {
        return next(new ApiError(400, store.closureMessage || 'المتجر مغلق مؤقتاً في الوقت الحالي'));
    }
    if (store.capabilities && store.capabilities.canReceiveOrders === false) {
        return next(new ApiError(403, 'هذا المتجر غير متاح لاستقبال طلبات جديدة حالياً'));
    }
    const Setting = require('../settings/setting.model');
    const orderFlags = await Setting.findAll({
        where: { key: ['enableOrders', 'globalCodEnabled'] }
    });
    const orderFlagsMap = Object.fromEntries(orderFlags.map((s) => [s.key, s.value]));
    if (orderFlagsMap.enableOrders === 'false') {
        return next(new ApiError(403, 'استقبال الطلبات متوقف مؤقتاً على مستوى المنصة للصيانة'));
    }

    const rawPayment = paymentMethod || 'cash_on_delivery';
    const chosenPayment = (rawPayment === 'wallet' || rawPayment === 'bank_transfer')
        ? 'whatsapp_transfer'
        : rawPayment;
    if (chosenPayment === 'cash_on_delivery' && orderFlagsMap.globalCodEnabled === 'false') {
        return next(new ApiError(400, 'خدمة الدفع عند الاستلام متوقفة مؤقتاً على مستوى المنصة'));
    }
    if (chosenPayment === 'cash_on_delivery' && store.capabilities && store.capabilities.canAcceptCod === false) {
        return next(new ApiError(400, 'خدمة الدفع عند الاستلام غير مفعلة لهذا المتجر'));
    }

    const minOrderAmount = store.minOrderAmount ? parseFloat(store.minOrderAmount) : 0;
    if (parseFloat(cart.subTotal) < minOrderAmount) {
        return next(new ApiError(400, `الحد الأدنى للطلب من هذا المتجر هو ${minOrderAmount}`));
    }

    // حساب المجموع باستخدام رسوم التوصيل (حسب المنطقة أو المتجر) + حد التوصيل المجاني
    let deliveryFee = store.deliveryFee ? parseFloat(store.deliveryFee) : 0.00;
    if (deliveryAddress && deliveryAddress.areaId) {
        const Area = require('../cities/area.model');
        const area = await Area.findByPk(deliveryAddress.areaId);
        if (area && area.deliveryFee !== null && area.deliveryFee !== undefined) {
            deliveryFee = parseFloat(area.deliveryFee);
        }
    }
    const freeThreshold = store.freeDeliveryThreshold ? parseFloat(store.freeDeliveryThreshold) : 0;
    if (freeThreshold > 0 && parseFloat(cart.subTotal) >= freeThreshold) {
        deliveryFee = 0.00;
    }
    let discount = 0.00;
    let coupon = null;

    // التحقق من الكوبون وتطبيقه
    if (couponCode) {
        coupon = await Coupon.findOne({
            where: { code: couponCode.toUpperCase(), isActive: true }
        });

        if (!coupon) {
            return next(new ApiError(400, 'الكوبون غير صالح أو منتهي الصلاحية'));
        }

        // التحقق من تبعية الكوبون للمتجر
        if (coupon.storeId && coupon.storeId !== cart.storeId) {
            return next(new ApiError(400, 'هذا الكوبون غير تابع لهذا المتجر'));
        }

        // التحقق من التواريخ
        const now = new Date();
        if (
            (coupon.startDate && now < new Date(coupon.startDate)) ||
            (coupon.endDate && now > new Date(coupon.endDate))
        ) {
            return next(new ApiError(400, 'الكوبون غير صالح في الوقت الحالي'));
        }

        // التحقق من حد الاستخدام
        if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
            return next(new ApiError(400, 'تم تجاوز حد استخدام هذا الكوبون'));
        }

        // التحقق من الحد الأدنى لقيمة الطلب
        const minOrderForCoupon = parseFloat(coupon.minOrderAmount || 0);
        if (parseFloat(cart.subTotal) < minOrderForCoupon) {
            return next(new ApiError(400, `الحد الأدنى لاستخدام الكوبون هو ${minOrderForCoupon} ريال`));
        }

        // حساب الخصم
        if (coupon.discountType === 'fixed') {
            discount = parseFloat(coupon.discountValue);
        } else if (coupon.discountType === 'percentage') {
            discount = (parseFloat(cart.subTotal) * parseFloat(coupon.discountValue)) / 100;
            if (coupon.maxDiscountAmount && discount > parseFloat(coupon.maxDiscountAmount)) {
                discount = parseFloat(coupon.maxDiscountAmount);
            }
        }
    }

    const totalAmount = Math.max(0, parseFloat(cart.subTotal) + deliveryFee - discount);

    // توليد رقم طلب فريد
    const orderNumber = `ORD-${Math.floor(Math.random() * 1000000000)}`;

    let order;
    let orderItemsData;

    const t = await sequelize.transaction();

    try {
        // التحقق من المخزون وتحديثه لكل عنصر داخل المعاملة
        for (const item of cart.items) {
            const product = await Product.findByPk(item.productId, { transaction: t });
            if (!product) {
                throw new ApiError(404, `المنتج غير موجود: ${item.productId}`);
            }

            if (product.stock < item.quantity) {
                throw new ApiError(400, `الكمية المطلوبة للمنتج (${product.name}) غير متوفرة في المخزون`);
            }

            // فحص مخزون الخاصية إن وجدت
            if (item.variantId) {
                const variant = await ProductVariant.findByPk(item.variantId, { transaction: t });
                if (variant) {
                    if (variant.stock < item.quantity) {
                        throw new ApiError(400, `الكمية المطلوبة للخاصية (${variant.attributeName}: ${variant.attributeValue}) غير متوفرة في المخزون`);
                    }
                    await ProductVariant.decrement('stock', {
                        by: item.quantity,
                        where: { id: item.variantId },
                        transaction: t
                    });
                }
            }

            // خصم كمية المنتج من المخزون
            await Product.decrement('stock', {
                by: item.quantity,
                where: { id: item.productId },
                transaction: t
            });
        }

        // زيادة عدد مرات استخدام الكوبون داخل المعاملة
        if (coupon) {
            await coupon.increment('usedCount', { transaction: t });
        }

        // حل اسم وسيلة الدفع وحالة الإيصال المبدئية
        let resolvedMethodName = paymentMethodName ? String(paymentMethodName).trim() : null;
        if (paymentMethodId) {
            try {
                const PaymentMethod = require('../payments/paymentMethod.model');
                const pm = await PaymentMethod.findByPk(paymentMethodId);
                if (pm && pm.nameAr) {
                    resolvedMethodName = pm.nameAr;
                }
            } catch (_) {}
        }

        const cleanReceiptUrl = paymentReceiptUrl ? String(paymentReceiptUrl).trim() : null;
        const cleanReference = paymentReference ? String(paymentReference).trim() : null;
        const hasTransferProof = Boolean(cleanReceiptUrl || cleanReference);
        const initialPaymentStatus = chosenPayment === 'whatsapp_transfer' && hasTransferProof
            ? 'pending_verification'
            : 'unpaid';

        // إنشاء الطلب
        order = await Order.create({
            orderNumber,
            userId,
            storeId: cart.storeId,
            subTotal: cart.subTotal,
            deliveryFee,
            discount,
            totalAmount,
            deliveryAddress,
            paymentMethod: chosenPayment,
            paymentMethodId: paymentMethodId || null,
            paymentMethodName: resolvedMethodName,
            paymentStatus: initialPaymentStatus,
            paymentReceiptUrl: cleanReceiptUrl,
            paymentReference: cleanReference,
            notes
        }, { transaction: t });

        // نقل المنتجات من السلة إلى الطلب
        orderItemsData = cart.items.map(item => {
            let variantDetails = null;
            if (item.variant) {
                variantDetails = {
                    attributeName: item.variant.attributeName,
                    attributeValue: item.variant.attributeValue
                };
            }

            return {
                orderId: order.id,
                productId: item.productId,
                productName: item.product ? item.product.name : '',
                variantDetails,
                quantity: item.quantity,
                unitPrice: item.price,
                totalPrice: parseFloat(item.price) * item.quantity
            };
        });

        await OrderItem.bulkCreate(orderItemsData, { transaction: t });

        // تفريغ السلة بعد إتمام الطلب
        await cart.destroy({ transaction: t });

        await t.commit();
    } catch (error) {
        await t.rollback();
        return next(error);
    }

    // توليد رابط واتساب
    const WhatsAppService = require('../../utils/whatsapp');
    const message = WhatsAppService.generateOrderMessage(order, store, req.user, orderItemsData);
    const whatsappLink = WhatsAppService.generateWhatsAppLink(store.whatsappNumber, message);

    // تحديث حالة الطلب إلى pending_whatsapp
    await order.update({ status: 'pending' }); // يمكن إضافة حالة pending_whatsapp لاحقاً

    // إرسال إشعار فوري + بث حي لصاحب المتجر والإدارة
    const receiptNotice = (order.paymentStatus === 'pending_verification')
        ? ' (مرفق إيصال تحويل للمراجعة)'
        : '';
    await dispatchOrderRealtime({
        recipientUserId: store.ownerId,
        storeId: store.id,
        notifyAdmins: true,
        event: 'order:created',
        eventPayload: {
            orderId: order.id,
            orderNumber: order.orderNumber,
            storeId: store.id,
            totalAmount: order.totalAmount,
            paymentStatus: order.paymentStatus,
            status: order.status
        },
        title: 'طلب جديد',
        message: `لقد تلقيت طلباً جديداً برقم #${order.orderNumber} بقيمة ${order.totalAmount} ريال${receiptNotice}`,
        type: 'order',
        link: `/orders/${order.id}`,
        pushData: { orderId: order.id, orderNumber: order.orderNumber }
    });

    res.status(201).json(new ApiResponse(201, { order, whatsappLink }, 'تم إنشاء الطلب بنجاح'));
});

// @desc    إنشاء طلب تواصل (Lead) مباشر من صفحة المنتج
// @route   POST /api/v1/orders/lead
// @access  Private (Customer)
exports.createLead = asyncHandler(async (req, res, next) => {
    const { productId, quantity, variantDetails } = req.body;
    const userId = req.user.id;

    const product = await Product.findByPk(productId, {
        include: [{ model: Store, as: 'store' }]
    });

    if (!product) {
        return next(new ApiError(404, 'المنتج غير موجود'));
    }

    const store = product.store;
    if (!store) {
        return next(new ApiError(404, 'المتجر غير موجود'));
    }

    // حساب السعر
    let unitPrice = parseFloat(product.discountPrice || product.price);
    let additionalPrice = 0;

    if (variantDetails && variantDetails.attributeName && variantDetails.attributeValue) {
        const variant = await ProductVariant.findOne({
            where: {
                productId,
                attributeName: variantDetails.attributeName,
                attributeValue: variantDetails.attributeValue
            }
        });
        if (variant) {
            additionalPrice = parseFloat(variant.additionalPrice || 0);
        }
    }

    unitPrice += additionalPrice;
    const totalPrice = unitPrice * (quantity || 1);

    // توليد رقم طلب فريد
    const orderNumber = `LEAD-${Math.floor(Math.random() * 1000000000)}`;

    // إنشاء الطلب (Lead)
    const order = await Order.create({
        orderNumber,
        userId,
        storeId: store.id,
        subTotal: totalPrice,
        deliveryFee: 0,
        totalAmount: totalPrice,
        deliveryAddress: {}, // غير مطلوب في الـ Lead
        paymentMethod: 'cash_on_delivery',
        status: 'new'
    });

    // إضافة المنتج للطلب
    await OrderItem.create({
        orderId: order.id,
        productId: product.id,
        productName: product.name,
        variantDetails,
        quantity: quantity || 1,
        unitPrice,
        totalPrice
    });

    // إرسال إشعار فوري + بث حي للتاجر والإدارة
    await dispatchOrderRealtime({
        recipientUserId: store.ownerId,
        storeId: store.id,
        notifyAdmins: true,
        event: 'order:created',
        eventPayload: {
            orderId: order.id,
            orderNumber: order.orderNumber,
            storeId: store.id,
            totalAmount: order.totalAmount,
            status: order.status
        },
        title: 'طلب تواصل جديد',
        message: `هناك عميل مهتم بالمنتج ${product.name} (رقم الطلب #${order.orderNumber})`,
        type: 'order',
        link: `/orders/${order.id}`,
        pushData: { orderId: order.id, orderNumber: order.orderNumber }
    });

    res.status(201).json(new ApiResponse(201, { order }, 'تم تسجيل طلب التواصل بنجاح'));
});

// @desc    جلب طلبات العميل
// @route   GET /api/v1/orders/my
// @access  Private (Customer)
exports.getMyOrders = asyncHandler(async (req, res, next) => {
    const { page, limit, status } = req.query;
    const whereClause = { userId: req.user.id };
    if (status && status !== 'all') {
        whereClause.status = status;
    }

    if (page || limit) {
        const { limit: qLimit, offset } = getPagination(page, limit || 12);
        const data = await Order.findAndCountAll({
            where: whereClause,
            order: [['created_at', 'DESC']],
            limit: qLimit,
            offset,
            distinct: true,
            include: [
                { model: Store, as: 'store', attributes: ['nameAr', 'nameEn', 'whatsappNumber'] },
                { model: OrderItem, as: 'items' }
            ]
        });
        return res.status(200).json(new ApiResponse(200, getPagingData(data, page, qLimit), 'تم جلب الطلبات بنجاح'));
    }

    const orders = await Order.findAll({
        where: whereClause,
        order: [['created_at', 'DESC']],
        limit: 50,
        include: [
            { model: Store, as: 'store', attributes: ['nameAr', 'nameEn', 'whatsappNumber'] },
            { model: OrderItem, as: 'items' }
        ]
    });

    res.status(200).json(new ApiResponse(200, orders, 'تم جلب الطلبات بنجاح'));
});

// @desc    جلب تفاصيل طلب معين
// @route   GET /api/v1/orders/:id
// @access  Private
exports.getOrderById = asyncHandler(async (req, res, next) => {
    const { id } = req.params;

    const order = await Order.findByPk(id, {
        include: [
            { model: Store, as: 'store', attributes: ['nameAr', 'nameEn', 'whatsappNumber', 'ownerId'] },
            { model: require('../users/user.model'), as: 'user', attributes: ['fullName', 'phone'] },
            { model: OrderItem, as: 'items' },
            { model: require('../reviews/review.model'), as: 'reviews' }
        ]
    });

    if (!order) {
        return next(new ApiError(404, 'الطلب غير موجود'));
    }

    // التحقق من الصلاحية (العميل صاحب الطلب، التاجر، المندوب المسند إليه، أو المدير)
    const isAssignedDriver = req.user.role === 'store_driver' && order.driverId === req.user.id;
    if (order.userId !== req.user.id && order.store.ownerId !== req.user.id && !isAssignedDriver && req.user.role !== 'admin') {
        return next(new ApiError(403, 'غير مصرح لك بعرض هذا الطلب'));
    }

    res.status(200).json(new ApiResponse(200, order, 'تم جلب تفاصيل الطلب بنجاح'));
});

// @desc    تحديث حالة الطلب
// @route   PUT /api/v1/orders/:id/status
// @access  Private (Store Owner)
exports.updateOrderStatus = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const { status } = req.body;

    const order = await Order.findByPk(id, {
        include: [
            { model: Store, as: 'store' },
            { model: OrderItem, as: 'items' }
        ]
    });

    if (!order) {
        return next(new ApiError(404, 'الطلب غير موجود'));
    }

    // التحقق من الصلاحية (صاحب المتجر، المدير، أو المندوب المسند إليه الطلب وفق صلاحياته)
    const isAssignedDriver = req.user.role === 'store_driver' && order.driverId === req.user.id;
    if (order.store.ownerId !== req.user.id && !isAssignedDriver && req.user.role !== 'admin') {
        return next(new ApiError(403, 'غير مصرح لك بتحديث حالة هذا الطلب'));
    }

    if (isAssignedDriver) {
        const perms = Array.isArray(req.user.permissions) ? req.user.permissions : [];
        if (status === 'on_the_way' && !perms.includes('orders.pickup')) {
            return next(new ApiError(403, 'ليس لديك صلاحية استلام الطلب وتحديثه إلى في الطريق'));
        }
        if (status === 'delivered' && !perms.includes('orders.deliver')) {
            return next(new ApiError(403, 'ليس لديك صلاحية تأكيد تسليم الطلب'));
        }
        if (status === 'delivered' && perms.includes('orders.verify_pin')) {
            if (!req.body.deliveryPin || String(req.body.deliveryPin).trim() !== String(order.deliveryPin)) {
                return next(new ApiError(400, 'رمز تأكيد التسليم (PIN) غير صحيح'));
            }
        }
        if (!['on_the_way', 'delivered'].includes(status)) {
            return next(new ApiError(403, 'صلاحيات المندوب تقتصر على التوصيل والتسليم فقط'));
        }
    }

    const oldStatus = order.status;
    await order.update({ status });

    // إذا تم تغيير الحالة إلى "تم التوصيل" (delivered) ولم تكن كذلك من قبل
    if (status === 'delivered' && oldStatus !== 'delivered') {
        const Product = require('../products/product.model');
        const ProductVariant = require('../products/variant.model');

        for (const item of order.items) {
            // 1. زيادة المبيعات
            await Product.increment('salesCount', {
                by: item.quantity,
                where: { id: item.productId }
            });

            // 2. نقص المخزون الأساسي للمنتج
            await Product.decrement('stock', {
                by: item.quantity,
                where: { id: item.productId }
            });

            // 3. نقص مخزون الخاصية (Variant) إن وجدت
            if (item.variantDetails) {
                let details = item.variantDetails;
                if (typeof details === 'string') {
                    try { details = JSON.parse(details); } catch (e) { details = null; }
                }

                if (details && details.attributeName && details.attributeValue) {
                    const variant = await ProductVariant.findOne({
                        where: {
                            productId: item.productId,
                            attributeName: details.attributeName,
                            attributeValue: details.attributeValue
                        }
                    });
                    if (variant) {
                        await variant.decrement('stock', { by: item.quantity });
                    }
                }
            }
        }
    }

    // إرسال إشعار فوري + بث حي للعميل بتحديث حالة الطلب
    let statusTextAr = '';
    switch (status) {
        case 'preparing':
            statusTextAr = 'جاري تجهيزه';
            break;
        case 'on_the_way':
            statusTextAr = 'في الطريق إليك';
            break;
        case 'delivered':
            statusTextAr = 'تم توصيله بنجاح';
            break;
        case 'cancelled':
            statusTextAr = 'تم إلغاؤه';
            break;
        default:
            statusTextAr = status;
    }

    await dispatchOrderRealtime({
        recipientUserId: order.userId,
        storeId: order.storeId,
        notifyAdmins: true,
        event: 'order:status_updated',
        eventPayload: {
            orderId: order.id,
            orderNumber: order.orderNumber,
            status,
            statusLabel: statusTextAr
        },
        title: 'تحديث حالة الطلب',
        message: `طلبك رقم #${order.orderNumber} أصبح الآن: ${statusTextAr}`,
        type: 'order',
        link: `/orders/${order.id}`,
        pushData: { orderId: order.id, status }
    });

    res.status(200).json(new ApiResponse(200, order, 'تم تحديث حالة الطلب بنجاح'));
});

// @desc    الحصول على رابط واتساب لطلب
// @route   GET /api/v1/orders/:id/whatsapp-link
// @access  Private (Customer)
exports.getWhatsAppLink = asyncHandler(async (req, res, next) => {
    const { id } = req.params;

    const order = await Order.findByPk(id, {
        include: [
            { model: Store, as: 'store' },
            { model: OrderItem, as: 'items' }
        ]
    });

    if (!order) {
        return next(new ApiError(404, 'الطلب غير موجود'));
    }

    if (order.userId !== req.user.id) {
        return next(new ApiError(403, 'غير مصرح لك'));
    }

    const WhatsAppService = require('../../utils/whatsapp');
    const message = WhatsAppService.generateOrderMessage(order, order.store, req.user, order.items);
    const whatsappLink = WhatsAppService.generateWhatsAppLink(order.store.whatsappNumber, message);

    res.status(200).json(new ApiResponse(200, { whatsappLink }, 'تم توليد الرابط بنجاح'));
});

// @desc    جلب طلبات المتجر الخاص بالتاجر المسجل
// @route   GET /api/v1/orders/store
// @access  Private (Store Owner)
exports.getStoreOrders = asyncHandler(async (req, res, next) => {
    const isDriver = req.user.role === 'store_driver';
    const store = isDriver && req.user.parentStoreId
        ? await Store.findByPk(req.user.parentStoreId)
        : await Store.findOne({ where: { ownerId: req.user.id } });
    if (!store) {
        return next(new ApiError(404, 'لم يتم العثور على متجر مرتبط بحسابك'));
    }

    const whereClause = { storeId: store.id };
    if (isDriver) {
        whereClause.driverId = req.user.id;
    }

    const { Op } = require('sequelize');
    const { page, limit, status, search } = req.query;
    if (status && status !== 'all') {
        whereClause.status = status;
    }
    if (search && String(search).trim()) {
        whereClause.orderNumber = { [Op.like]: `%${String(search).trim()}%` };
    }

    if (page || limit) {
        const { limit: qLimit, offset } = getPagination(page, limit || 15);
        const data = await Order.findAndCountAll({
            where: whereClause,
            order: [['created_at', 'DESC']],
            limit: qLimit,
            offset,
            distinct: true,
            include: [
                { model: require('../users/user.model'), as: 'user', attributes: ['fullName', 'phone'] }
            ]
        });
        return res.status(200).json(new ApiResponse(200, getPagingData(data, page, qLimit), 'تم جلب طلبات المتجر بنجاح'));
    }

    const orders = await Order.findAll({
        where: whereClause,
        order: [['created_at', 'DESC']],
        limit: 100,
        include: [
            { model: require('../users/user.model'), as: 'user', attributes: ['fullName', 'phone'] }
        ]
    });

    res.status(200).json(new ApiResponse(200, orders, 'تم جلب طلبات المتجر بنجاح'));
});

// @desc    إسناد طلب إلى مندوب توصيل تابع للمتجر
// @route   PUT /api/v1/orders/:id/assign-driver
// @access  Private (Store Owner)
exports.assignOrderDriver = asyncHandler(async (req, res, next) => {
    const { driverId, estimatedMinutes } = req.body;
    const order = await Order.findByPk(req.params.id, {
        include: [{ model: Store, as: 'store' }]
    });
    if (!order) {
        return next(new ApiError(404, 'الطلب غير موجود'));
    }
    if (order.store.ownerId !== req.user.id && req.user.role !== 'admin') {
        return next(new ApiError(403, 'غير مصرح لك بإسناد هذا الطلب'));
    }

    const User = require('../users/user.model');
    const driver = await User.findOne({
        where: { id: driverId, role: 'store_driver', parentStoreId: order.storeId }
    });
    if (!driver) {
        return next(new ApiError(404, 'المندوب غير موجود أو لا يتبع لهذا المتجر'));
    }

    await order.update({
        driverId: driver.id,
        driverName: driver.fullName,
        driverPhone: driver.phone,
        estimatedMinutes: estimatedMinutes ? parseInt(estimatedMinutes, 10) : null
    });

    await dispatchOrderRealtime({
        recipientUserId: driver.id,
        storeId: order.storeId,
        event: 'order:assigned',
        eventPayload: {
            orderId: order.id,
            orderNumber: order.orderNumber,
            driverId: driver.id
        },
        title: 'تم إسناد طلب جديد لك',
        message: `أُسند إليك توصيل الطلب رقم #${order.orderNumber}`,
        type: 'order',
        link: `/orders/${order.id}`,
        pushData: { orderId: order.id }
    });

    res.status(200).json(new ApiResponse(200, order, `تم إسناد الطلب للمندوب ${driver.fullName} بنجاح`));
});

// @desc    إرفاق أو تحديث إيصال الدفع للطلب من قِبل العميل
// @route   PUT /api/v1/orders/:id/payment-receipt
// @access  Private (Customer)
exports.submitPaymentReceipt = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const { paymentMethodId, paymentMethodName, paymentReceiptUrl, paymentReference } = req.body;

    const order = await Order.findByPk(id, {
        include: [{ model: Store, as: 'store' }]
    });
    if (!order) {
        return next(new ApiError(404, 'الطلب غير موجود'));
    }
    if (order.userId !== req.user.id && req.user.role !== 'admin') {
        return next(new ApiError(403, 'غير مصرح لك بتعديل إيصال هذا الطلب'));
    }

    let resolvedMethodName = paymentMethodName ? String(paymentMethodName).trim() : order.paymentMethodName;
    if (paymentMethodId) {
        try {
            const PaymentMethod = require('../payments/paymentMethod.model');
            const pm = await PaymentMethod.findByPk(paymentMethodId);
            if (pm && pm.nameAr) {
                resolvedMethodName = pm.nameAr;
            }
        } catch (_) {}
    }

    const cleanReceiptUrl = paymentReceiptUrl !== undefined
        ? (String(paymentReceiptUrl || '').trim() || order.paymentReceiptUrl)
        : order.paymentReceiptUrl;
    const cleanReference = paymentReference !== undefined
        ? (String(paymentReference || '').trim() || order.paymentReference)
        : order.paymentReference;

    await order.update({
        paymentMethod: 'whatsapp_transfer',
        paymentMethodId: paymentMethodId || order.paymentMethodId,
        paymentMethodName: resolvedMethodName,
        paymentReceiptUrl: cleanReceiptUrl,
        paymentReference: cleanReference,
        paymentStatus: 'pending_verification',
        paymentNote: null
    });

    if (order.store && order.store.ownerId) {
        await dispatchOrderRealtime({
            recipientUserId: order.store.ownerId,
            storeId: order.storeId,
            notifyAdmins: true,
            event: 'order:payment_updated',
            eventPayload: {
                orderId: order.id,
                orderNumber: order.orderNumber,
                paymentStatus: 'pending_verification'
            },
            title: 'إيصال دفع جديد للمراجعة',
            message: `أرفق العميل إيصال تحويل للطلب رقم #${order.orderNumber}`,
            type: 'order',
            link: `/orders/${order.id}`,
            pushData: { orderId: order.id, paymentStatus: 'pending_verification' }
        });
    }

    res.status(200).json(new ApiResponse(200, order, 'تم إرفاق إيصال الدفع وهو بانتظار التأكيد'));
});

// @desc    تأكيد أو رفض إيصال الدفع للطلب (التاجر أو المدير)
// @route   PUT /api/v1/orders/:id/verify-payment  &  PUT /api/v1/admin/orders/:id/verify-payment
// @access  Private (Store Owner / Admin)
exports.verifyOrderPayment = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const { paymentStatus, paymentNote } = req.body;

    const order = await Order.findByPk(id, {
        include: [{ model: Store, as: 'store' }]
    });
    if (!order) {
        return next(new ApiError(404, 'الطلب غير موجود'));
    }

    const isOwner = order.store && order.store.ownerId === req.user.id;
    if (!isOwner && req.user.role !== 'admin') {
        return next(new ApiError(403, 'غير مصرح لك بمراجعة الدفع لهذا الطلب'));
    }

    const cleanNote = paymentNote !== undefined && paymentNote !== null
        ? String(paymentNote).trim()
        : null;

    await order.update({
        paymentStatus,
        paymentNote: cleanNote
    });

    const Notification = require('../notifications/notification.model');
    let title = 'تحديث حالة الدفع';
    let message = `تم تحديث حالة الدفع لطلبك رقم #${order.orderNumber}`;
    if (paymentStatus === 'verified') {
        title = 'تم تأكيد استلام الدفع';
        message = `تم التحقق وتأكيد استلام الحوالة للطلب رقم #${order.orderNumber}`;
    } else if (paymentStatus === 'rejected') {
        title = 'تعذر قبول إيصال الدفع';
        message = `يرجى إعادة التحقق من إيصال الطلب رقم #${order.orderNumber}${cleanNote ? `: ${cleanNote}` : ''}`;
    }

    await dispatchOrderRealtime({
        recipientUserId: order.userId,
        storeId: order.storeId,
        notifyAdmins: true,
        event: 'order:payment_updated',
        eventPayload: {
            orderId: order.id,
            orderNumber: order.orderNumber,
            paymentStatus,
            paymentNote: cleanNote
        },
        title,
        message,
        type: 'order',
        link: `/orders/${order.id}`,
        pushData: { orderId: order.id, paymentStatus }
    });

    res.status(200).json(
        new ApiResponse(
            200,
            order,
            paymentStatus === 'verified'
                ? 'تم تأكيد استلام الدفع بنجاح'
                : (paymentStatus === 'rejected' ? 'تم رفض الإيصال وإشعار العميل' : 'تم تحديث حالة الدفع')
        )
    );
});
