const PERMISSION_GROUPS = [
    {
        group: 'الإحصائيات والتقارير والمالية',
        items: [
            { key: 'dashboard.view', label: 'عرض لوحة القيادة والمؤشرات' },
            { key: 'reports.view', label: 'عرض التقارير المتقدمة' },
            { key: 'reports.export', label: 'تصدير البيانات (CSV)' },
            { key: 'finance.ledger', label: 'الاطلاع على الكشوفات المالية والعمولات' }
        ]
    },
    {
        group: 'التجار والمتاجر (صلاحيات دقيقة)',
        items: [
            { key: 'stores.view', label: 'عرض التجار والمتاجر' },
            { key: 'stores.approve', label: 'اعتماد وتفعيل المتاجر الجديدة' },
            { key: 'stores.block', label: 'رفض أو حظر المتاجر' },
            { key: 'stores.featured', label: 'تمييز المتاجر وجدولتها' },
            { key: 'stores.controls', label: 'تحديد صلاحيات المتاجر والحدود والعمولة' },
            { key: 'stores.settle', label: 'تسوية العمولات المالية للمتاجر' },
            { key: 'stores.manage', label: 'صلاحية شاملة للمتاجر (كافة الإجراءات)' }
        ]
    },
    {
        group: 'المنتجات والطلبات والعملاء',
        items: [
            { key: 'products.view', label: 'عرض المنتجات' },
            { key: 'products.manage', label: 'إخفاء/إظهار/تمييز المنتجات' },
            { key: 'orders.view', label: 'استعراض الطلبات والرادار' },
            { key: 'orders.manage', label: 'تحديث وإلغاء حالات الطلبات' },
            { key: 'customers.view', label: 'عرض العملاء' },
            { key: 'customers.manage', label: 'تعديل/حظر/حذف العملاء' },
            { key: 'customers.force_logout', label: 'طرد جلسات المستخدمين النشطة' }
        ]
    },
    {
        group: 'الاشتراكات والتسويق',
        items: [
            { key: 'subscriptions.manage', label: 'إدارة خطط الاشتراكات وتعيينها' },
            { key: 'banners.manage', label: 'إدارة البنرات والإعلانات' },
            { key: 'coupons.manage', label: 'إدارة كوبونات الخصم' },
            { key: 'categories.manage', label: 'إدارة التصنيفات' },
            { key: 'cities.manage', label: 'إدارة المدن والمناطق' },
            { key: 'marketing.manage', label: 'صلاحية تسويق شاملة' }
        ]
    },
    {
        group: 'الدعم الفني والتقييمات والإشعارات',
        items: [
            { key: 'support.tickets', label: 'الرد على تذاكر الدعم وإغلاقها' },
            { key: 'support.password_resets', label: 'معالجة طلبات استعادة كلمة المرور' },
            { key: 'reviews.moderate', label: 'مراجعة وإخفاء تقييمات العملاء' },
            { key: 'faq.manage', label: 'إدارة الأسئلة الشائعة وردود الأتمتة' },
            { key: 'support.manage', label: 'صلاحية دعم وتقييمات شاملة' },
            { key: 'notifications.send', label: 'إرسال إشعارات جماعية وموجهة' }
        ]
    },
    {
        group: 'المشرفون والأمان والنظام',
        items: [
            { key: 'logs.view', label: 'الاطلاع على سجل النشاطات' },
            { key: 'security.manage', label: 'حظر IP، طرد المستخدمين، وتنظيف السجلات' },
            { key: 'admins.view', label: 'عرض قائمة المشرفين' },
            { key: 'admins.create', label: 'إنشاء مشرف جديد' },
            { key: 'admins.permissions', label: 'تعديل صلاحيات المشرفين' },
            { key: 'admins.delete', label: 'حذف المشرفين' },
            { key: 'admins.manage', label: 'إدارة المشرفين بالكامل' },
            { key: 'system.cache', label: 'تفريغ الكاش المؤقت' },
            { key: 'system.backup', label: 'تصدير النسخة الاحتياطية الكاملة للمنصة' },
            { key: 'settings.legal', label: 'تعديل الصفحات القانونية (الشروط والخصوصية)' },
            { key: 'settings.manage', label: 'إعدادات النظام، الصيانة، والتحكم الشامل' }
        ]
    }
];

const PERMISSION_ALIASES = {
    'stores.manage': ['stores.approve', 'stores.block', 'stores.featured', 'stores.controls', 'stores.settle', 'finance.ledger'],
    'marketing.manage': ['banners.manage', 'coupons.manage', 'categories.manage', 'cities.manage'],
    'support.manage': ['support.tickets', 'support.password_resets', 'reviews.moderate', 'faq.manage'],
    'admins.manage': ['admins.view', 'admins.create', 'admins.permissions', 'admins.delete'],
    'security.manage': ['customers.force_logout'],
    'settings.manage': ['system.cache', 'system.backup', 'settings.legal'],
    'reports.view': ['finance.ledger']
};

const ALL_PERMISSION_KEYS = PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => i.key));

const ROLE_PRESETS = {
    super_admin: {
        label: 'مدير عام (Super Admin)',
        permissions: ['*']
    },
    store_moderator: {
        label: 'مراجع متاجر ومحتوى',
        permissions: ['dashboard.view', 'stores.view', 'stores.manage', 'stores.controls', 'products.view', 'products.manage', 'marketing.manage']
    },
    support_agent: {
        label: 'موظف دعم فني',
        permissions: ['dashboard.view', 'orders.view', 'customers.view', 'support.tickets', 'support.password_resets', 'reviews.moderate', 'faq.manage', 'notifications.send']
    },
    finance_manager: {
        label: 'محاسب ومشرف مالي',
        permissions: ['dashboard.view', 'reports.view', 'reports.export', 'finance.ledger', 'stores.settle', 'subscriptions.manage', 'orders.view', 'stores.view']
    },
    marketing_manager: {
        label: 'مسؤول تسويق وعروض',
        permissions: ['dashboard.view', 'banners.manage', 'coupons.manage', 'categories.manage', 'cities.manage', 'stores.view', 'stores.featured', 'notifications.send']
    },
    security_auditor: {
        label: 'مراقب أمني',
        permissions: ['dashboard.view', 'logs.view', 'security.manage', 'customers.force_logout']
    }
};

const DEFAULT_STORE_CAPABILITIES = {
    canAddProducts: true,
    canCreateCoupons: true,
    canRunAds: true,
    canAcceptCod: true,
    canReceiveOrders: true,
    canCustomizeTheme: true
};

const STORE_CAPABILITIES_CATALOG = [
    { key: 'canAddProducts', label: 'إضافة وتعديل المنتجات', description: 'السماح للتاجر بإضافة منتجات جديدة وتعديل المخزون' },
    { key: 'canReceiveOrders', label: 'استقبال الطلبات الجديدة', description: 'تفعيل استقبال طلبات العملاء عبر المتجر' },
    { key: 'canCreateCoupons', label: 'إنشاء كوبونات الخصم', description: 'إمكانية إطلاق أكواد خصم ترويجية للعملاء' },
    { key: 'canRunAds', label: 'العروض والإعلانات المروجة', description: 'السماح برفع عروض وبنرات ترويجية داخل التطبيق' },
    { key: 'canAcceptCod', label: 'الدفع عند الاستلام (COD)', description: 'تفعيل خيار الدفع النقدي عند التوصيل لطلبات المتجر' },
    { key: 'canCustomizeTheme', label: 'تخصيص واجهة المتجر', description: 'السماح بتعديل الشعار والغلاف والسياسات' }
];

module.exports = {
    PERMISSION_GROUPS,
    PERMISSION_ALIASES,
    ALL_PERMISSION_KEYS,
    ROLE_PRESETS,
    DEFAULT_STORE_CAPABILITIES,
    STORE_CAPABILITIES_CATALOG
};
