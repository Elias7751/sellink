const { Op } = require('sequelize');
const Category = require('./category.model');
const Store = require('../stores/store.model');
const Product = require('../products/product.model');
const Ad = require('../ads/ad.model');
const ApiError = require('../../utils/ApiError');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { clearCache } = require('../../middleware/cache');
const { getPagination, getPagingData } = require('../../utils/pagination');

// دالة مساعدة لتحويل النص إلى slug متوافق مع الروابط
const slugify = (text) => {
    const base = String(text || '')
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^\w\u0621-\u064A-]+/g, '')
        .replace(/--+/g, '-')
        .replace(/^-+|-+$/g, '');
    return base || `cat-${Date.now()}`;
};

// @desc    جلب كل التصنيفات النشطة للعملاء والمتاجر
// @route   GET /api/v1/categories
// @access  Public
exports.getCategories = asyncHandler(async (req, res, next) => {
    const { page, limit } = req.query;
    if (page || limit) {
        const { limit: qLimit, offset } = getPagination(page, limit || 20);
        const data = await Category.findAndCountAll({
            where: { isActive: true, parentId: null },
            include: [{ model: Category, as: 'subcategories', where: { isActive: true }, required: false }],
            order: [['sortOrder', 'ASC'], ['created_at', 'DESC']],
            limit: qLimit,
            offset,
            distinct: true
        });
        return res.status(200).json(new ApiResponse(200, getPagingData(data, page, qLimit), 'تم جلب التصنيفات بنجاح'));
    }

    const categories = await Category.findAll({
        where: { isActive: true, parentId: null },
        include: [{ model: Category, as: 'subcategories', where: { isActive: true }, required: false }],
        order: [['sortOrder', 'ASC'], ['created_at', 'DESC']]
    });
    res.status(200).json(new ApiResponse(200, categories, 'تم جلب التصنيفات بنجاح'));
});

// @desc    جلب جميع التصنيفات لإدارة النظام (تشمل المخفية)
// @route   GET /api/v1/categories/admin
// @access  Private (Admin)
exports.getAdminCategories = asyncHandler(async (req, res, next) => {
    const categories = await Category.findAll({
        where: { parentId: null },
        include: [{ model: Category, as: 'subcategories', required: false }],
        order: [['sortOrder', 'ASC'], ['created_at', 'DESC']]
    });
    res.status(200).json(new ApiResponse(200, categories, 'تم جلب التصنيفات بنجاح'));
});

// @desc    إنشاء تصنيف جديد
// @route   POST /api/v1/categories
// @access  Private (Admin)
exports.createCategory = asyncHandler(async (req, res, next) => {
    const { nameAr, nameEn, description, parentId, sortOrder, image, isActive } = req.body;

    const cleanNameAr = nameAr ? String(nameAr).trim() : '';
    if (!cleanNameAr) {
        return next(new ApiError(400, 'يرجى إدخال اسم القسم بالعربية'));
    }

    const cleanNameEn = nameEn && String(nameEn).trim() ? String(nameEn).trim() : null;
    const cleanDesc = description && String(description).trim() ? String(description).trim() : null;
    const cleanImage = image && String(image).trim() ? String(image).trim() : null;

    let slug = slugify(cleanNameEn || cleanNameAr);
    const existingSlug = await Category.findOne({ where: { slug } });
    if (existingSlug) {
        if (cleanNameEn) {
            return next(new ApiError(400, 'التصنيف موجود بالفعل (الاسم الإنجليزي أو المعرّف مكرر)'));
        }
        slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const existingAr = await Category.findOne({ where: { nameAr: cleanNameAr } });
    if (existingAr) {
        return next(new ApiError(400, 'يوجد قسم آخر بنفس الاسم العربي'));
    }

    if (cleanNameEn) {
        const existingEn = await Category.findOne({ where: { nameEn: cleanNameEn } });
        if (existingEn) {
            return next(new ApiError(400, 'يوجد قسم آخر بنفس الاسم الإنجليزي'));
        }
    }

    if (parentId) {
        const parent = await Category.findByPk(parentId);
        if (!parent) {
            return next(new ApiError(404, 'التصنيف الرئيسي المحدد غير موجود'));
        }
    }

    const category = await Category.create({
        nameAr: cleanNameAr,
        nameEn: cleanNameEn,
        slug,
        description: cleanDesc,
        parentId: parentId || null,
        sortOrder: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 0,
        image: cleanImage,
        isActive: isActive !== undefined ? Boolean(isActive) : true
    });

    await clearCache('cache:/api/v1/categories*');

    res.status(201).json(new ApiResponse(201, category, 'تم إنشاء القسم بنجاح'));
});

// @desc    تعديل تصنيف موجود
// @route   PUT /api/v1/categories/:id
// @access  Private (Admin)
exports.updateCategory = asyncHandler(async (req, res, next) => {
    const { id } = req.params;
    const { nameAr, nameEn, description, parentId, sortOrder, image, isActive } = req.body;

    const category = await Category.findByPk(id);
    if (!category) {
        return next(new ApiError(404, 'القسم غير موجود'));
    }

    const cleanNameAr = nameAr !== undefined ? String(nameAr).trim() : category.nameAr;
    if (!cleanNameAr) {
        return next(new ApiError(400, 'اسم القسم بالعربية مطلوب'));
    }

    const cleanNameEn = nameEn !== undefined
        ? (nameEn && String(nameEn).trim() ? String(nameEn).trim() : null)
        : category.nameEn;

    const dupAr = await Category.findOne({ where: { nameAr: cleanNameAr, id: { [Op.ne]: id } } });
    if (dupAr) {
        return next(new ApiError(400, 'يوجد قسم آخر بنفس الاسم العربي'));
    }

    if (cleanNameEn) {
        const dupEn = await Category.findOne({ where: { nameEn: cleanNameEn, id: { [Op.ne]: id } } });
        if (dupEn) {
            return next(new ApiError(400, 'يوجد قسم آخر بنفس الاسم الإنجليزي'));
        }
    }

    let nextSlug = category.slug;
    if (nameEn !== undefined || nameAr !== undefined) {
        const candidateSlug = slugify(cleanNameEn || cleanNameAr);
        const dupSlug = await Category.findOne({ where: { slug: candidateSlug, id: { [Op.ne]: id } } });
        nextSlug = dupSlug ? `${candidateSlug}-${id.slice(0, 4)}` : candidateSlug;
    }

    const updateData = {
        nameAr: cleanNameAr,
        nameEn: cleanNameEn,
        slug: nextSlug
    };

    if (description !== undefined) {
        updateData.description = description && String(description).trim() ? String(description).trim() : null;
    }
    if (image !== undefined) {
        updateData.image = image && String(image).trim() ? String(image).trim() : null;
    }
    if (parentId !== undefined) {
        updateData.parentId = parentId || null;
    }
    if (sortOrder !== undefined) {
        updateData.sortOrder = Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : category.sortOrder;
    }
    if (isActive !== undefined) {
        updateData.isActive = Boolean(isActive);
    }

    await category.update(updateData);
    await clearCache('cache:/api/v1/categories*');

    res.status(200).json(new ApiResponse(200, category, 'تم تحديث القسم بنجاح'));
});

// @desc    حذف تصنيف
// @route   DELETE /api/v1/categories/:id
// @access  Private (Admin)
exports.deleteCategory = asyncHandler(async (req, res, next) => {
    const { id } = req.params;

    const category = await Category.findByPk(id);
    if (!category) {
        return next(new ApiError(404, 'القسم غير موجود'));
    }

    const [storesCount, productsCount, subCount] = await Promise.all([
        Store.count({ where: { categoryId: id } }),
        Product.count({ where: { categoryId: id } }),
        Category.count({ where: { parentId: id } })
    ]);

    if (storesCount > 0 || productsCount > 0 || subCount > 0) {
        return next(
            new ApiError(
                400,
                `لا يمكن حذف القسم لوجود ${storesCount} متجر و${productsCount} منتج و${subCount} قسم فرعي مرتبط به. يمكنك إخفاؤه بدلاً من الحذف.`
            )
        );
    }

    await Ad.update({ categoryId: null }, { where: { categoryId: id } });
    await category.destroy();
    await clearCache('cache:/api/v1/categories*');

    res.status(200).json(new ApiResponse(200, null, 'تم حذف القسم بنجاح'));
});
