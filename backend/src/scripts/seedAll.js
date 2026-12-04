const dotenv = require('dotenv');
dotenv.config();

const sequelize = require('../config/database');
require('../routes'); // تحميل كافة النماذج لضمان مزامنة جميع الجداول
const User = require('../modules/users/user.model');
const Store = require('../modules/stores/store.model');
const SubscriptionPlan = require('../modules/subscriptions/plan.model');
const Category = require('../modules/categories/category.model');
const Product = require('../modules/products/product.model');
const Ad = require('../modules/ads/ad.model');
const City = require('../modules/cities/city.model');
const Area = require('../modules/cities/area.model');
const Offer = require('../modules/offers/offer.model');
const Coupon = require('../modules/coupons/coupon.model');
const Order = require('../modules/orders/order.model');
const PaymentMethod = require('../modules/payments/paymentMethod.model');

const seedAll = async () => {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Database connected successfully.');

    // Sync database schema to add any missing columns like delivery_fee
    console.log('Syncing database schema...');
    await sequelize.sync({ alter: true });

    // 1. Seed Admin
    console.log('Seeding admin user...');
    let admin = await User.findOne({ where: { phone: '777777777' } });
    if (admin) {
      admin.password = 'password123';
      admin.role = 'admin';
      admin.status = 'active';
      await admin.save();
      console.log('Admin user updated successfully.');
    } else {
      admin = await User.create({
        fullName: 'مدير النظام',
        email: 'admin@admin.com',
        password: 'password123',
        phone: '777777777',
        role: 'admin',
        status: 'active'
      });
      console.log('Admin user created successfully.');
    }

    // 2. Seed Subscription Plans
    console.log('Seeding subscription plans...');
    const plans = [
      {
        nameAr: 'الخطة المجانية',
        nameEn: 'Free Plan',
        descriptionAr: 'ابدأ متجرك مجاناً مع ميزات أساسية',
        descriptionEn: 'Start your store for free with basic features',
        price: 0.00,
        durationDays: 30,
        maxProducts: 10,
        features: ['إضافة حتى 10 منتجات', 'دعم فني عبر البريد', 'تقارير مبيعات مبسطة']
      },
      {
        nameAr: 'الخطة الأساسية',
        nameEn: 'Basic Plan',
        descriptionAr: 'خطة مثالية للمتاجر الناشئة والمتوسطة',
        descriptionEn: 'Perfect plan for startup and medium stores',
        price: 10.00,
        durationDays: 30,
        maxProducts: 100,
        features: ['إضافة حتى 100 منتج', 'دعم فني سريع', 'تقارير مبيعات متقدمة', 'كوبونات الخصم والعروض']
      },
      {
        nameAr: 'الخطة المميزة',
        nameEn: 'Premium Plan',
        descriptionAr: 'خطة غير محدودة للمتاجر الكبيرة والشركات',
        descriptionEn: 'Unlimited plan for large stores and brands',
        price: 30.00,
        durationDays: 30,
        maxProducts: -1,
        features: ['منتجات غير محدودة', 'دعم فني 24/7', 'تحليلات مبيعات تفصيلية', 'كوبونات وعروض غير محدودة', 'أولوية الظهور في المنصة']
      }
    ];

    for (const plan of plans) {
      const existingPlan = await SubscriptionPlan.findOne({ where: { nameEn: plan.nameEn } });
      if (!existingPlan) {
        await SubscriptionPlan.create(plan);
      } else {
        await existingPlan.update(plan);
      }
    }
    console.log('Subscription plans seeded successfully.');

    // 3. Cleanup legacy hardcoded default categories if unused (Admin manages categories directly)
    console.log('Checking legacy default categories...');
    const legacySlugs = ['electronics', 'fashion', 'supermarket', 'restaurants'];
    for (const slug of legacySlugs) {
      const legacyCat = await Category.findOne({ where: { slug } });
      if (!legacyCat) continue;
      const [storesCount, productsCount, subCount] = await Promise.all([
        Store.count({ where: { categoryId: legacyCat.id } }),
        Product.count({ where: { categoryId: legacyCat.id } }),
        Category.count({ where: { parentId: legacyCat.id } })
      ]);
      if (storesCount === 0 && productsCount === 0 && subCount === 0) {
        await Ad.update({ categoryId: null }, { where: { categoryId: legacyCat.id } });
        await legacyCat.destroy();
        console.log(`Removed legacy unlinked category: ${slug}`);
      } else {
        console.log(`Skipped category "${slug}" (linked to existing stores/products).`);
      }
    }
    console.log('Categories cleanup check complete (managed by Admin Panel).');

    // 4. Seed Cities & Areas
    console.log('Seeding cities and areas...');
    const citiesData = [
      {
        nameAr: 'صنعاء',
        nameEn: 'Sanaa',
        areas: [
          { nameAr: 'حدة', nameEn: 'Hadda', deliveryFee: 1000 },
          { nameAr: 'السبعين', nameEn: 'Al-Sabeen', deliveryFee: 1200 },
          { nameAr: 'التحرير', nameEn: 'Al-Tahrir', deliveryFee: 800 }
        ]
      },
      {
        nameAr: 'عدن',
        nameEn: 'Aden',
        areas: [
          { nameAr: 'كريتر', nameEn: 'Crater', deliveryFee: 1500 },
          { nameAr: 'المنصورة', nameEn: 'Al-Mansoura', deliveryFee: 1500 },
          { nameAr: 'الشيخ عثمان', nameEn: 'Sheikh Othman', deliveryFee: 1800 }
        ]
      }
    ];

    for (const cityData of citiesData) {
      let city = await City.findOne({ where: { nameEn: cityData.nameEn } });
      if (!city) {
        city = await City.create({ nameAr: cityData.nameAr, nameEn: cityData.nameEn });
      }
      for (const areaData of cityData.areas) {
        const existingArea = await Area.findOne({ where: { cityId: city.id, nameEn: areaData.nameEn } });
        if (!existingArea) {
          await Area.create({
            nameAr: areaData.nameAr,
            nameEn: areaData.nameEn,
            cityId: city.id,
            deliveryFee: areaData.deliveryFee
          });
        }
      }
    }
    console.log('Cities and areas seeded successfully.');

    // 5. Seed initial payment methods only if payment_methods table is completely empty
    const existingMethodsCount = await PaymentMethod.count();
    if (existingMethodsCount === 0) {
      await PaymentMethod.bulkCreate([
        {
          nameAr: 'الدفع عند الاستلام',
          nameEn: 'Cash on Delivery',
          type: 'cash_on_delivery',
          instructions: 'ادفع نقداً عند استلام الطلب من المندوب',
          isActive: true,
          sortOrder: 0
        },
        {
          nameAr: 'الكريمي',
          nameEn: 'Kuraimi Bank',
          type: 'wallet',
          instructions: 'يرجى إرفاق رقم الحوالة أو المرجع بعد التحويل',
          isActive: true,
          sortOrder: 1
        }
      ]);
      console.log('Initial payment methods seeded (editable via Admin Panel).');
    }

    console.log('All default data seeded successfully!');
  } catch (error) {
    console.error('Error seeding data:', error);
    process.exitCode = 1;
  } finally {
    try {
      await sequelize.close();
      console.log('Database connection closed.');
    } catch (closeError) {
      console.error('Error closing database connection:', closeError);
    }
  }
};

if (require.main === module) {
  seedAll().then(() => {
    process.exit(process.exitCode || 0);
  });
}

module.exports = seedAll;
