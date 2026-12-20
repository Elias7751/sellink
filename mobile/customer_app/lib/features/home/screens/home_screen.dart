import 'package:flutter/material.dart';
import 'package:get/get.dart';
import '../controllers/home_controller.dart';
import '../../../routes/app_pages.dart';
import '../../notifications/controllers/notification_controller.dart';
import '../../../core/widgets/sellink_ui_effects.dart';
import '../../../core/widgets/category_image.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final HomeController homeController = Get.put(HomeController());

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        centerTitle: false,
        title: Row(
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: const Color(0xFF059669),
                borderRadius: BorderRadius.circular(8),
              ),
              alignment: Alignment.center,
              child: const Text(
                'S',
                style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 17),
              ),
            ),
            const SizedBox(width: 10),
            const Text(
              'Sellink',
              style: TextStyle(fontWeight: FontWeight.bold, fontSize: 20),
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.search),
            tooltip: 'بحث عن منتج أو متجر',
            onPressed: () {
              showSearch(
                context: context,
                delegate: _StorefrontSearchDelegate(homeController),
              );
            },
          ),
          Obx(() {
            final notificationController = Get.put(NotificationController());
            return Stack(
              children: [
                IconButton(
                  icon: const Icon(Icons.notifications_outlined),
                  onPressed: () {
                    Get.toNamed(Routes.NOTIFICATIONS);
                  },
                ),
                if (notificationController.unreadCount.value > 0)
                  Positioned(
                    right: 8,
                    top: 8,
                    child: Container(
                      padding: const EdgeInsets.all(2),
                      decoration: BoxDecoration(
                        color: Colors.red,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      constraints: const BoxConstraints(
                        minWidth: 16,
                        minHeight: 16,
                      ),
                      child: Text(
                        '${notificationController.unreadCount.value}',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                        ),
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ),
              ],
            );
          }),
        ],
      ),
      body: Obx(() {
        if (homeController.isLoading.value) {
          return const SellinkHomeSkeleton();
        }

        return RefreshIndicator(
          onRefresh: homeController.fetchHomeData,
          color: const Color(0xFF059669),
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SellinkOfflineBanner(onRetry: homeController.fetchHomeData),
              // التصنيفات والأقسام (في الأعلى)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: [
                        Text(
                          'الأقسام',
                          style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        if (homeController.categories.isNotEmpty) ...[
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                            decoration: BoxDecoration(
                              color: const Color(0xFF059669).withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              '${homeController.categories.length}',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFF059669),
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                    TextButton.icon(
                      onPressed: () {
                        if (homeController.categories.isEmpty) {
                          Get.toNamed(Routes.STORES);
                          return;
                        }
                        showModalBottomSheet(
                          context: context,
                          isScrollControlled: true,
                          backgroundColor: Colors.transparent,
                          builder: (ctx) => _AllCategoriesSheet(
                            categories: homeController.categories,
                          ),
                        );
                      },
                      icon: const Icon(Icons.grid_view_rounded, size: 17),
                      label: const Text('عرض الكل'),
                    ),
                  ],
                ),
              ),
              if (homeController.categories.isEmpty)
                Container(
                  margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                  decoration: BoxDecoration(
                    color: Theme.of(context).cardColor,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: Colors.grey.withValues(alpha: 0.16)),
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 42,
                        height: 42,
                        decoration: BoxDecoration(
                          color: const Color(0xFF059669).withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: const Icon(Icons.category_outlined, color: Color(0xFF059669)),
                      ),
                      const SizedBox(width: 12),
                      const Expanded(
                        child: Text(
                          'لا توجد أقسام مضافة حالياً',
                          style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                        ),
                      ),
                    ],
                  ),
                )
              else
                SizedBox(
                  height: 132,
                  child: ListView.builder(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                    itemCount: homeController.categories.length,
                    itemBuilder: (context, index) {
                      final category = homeController.categories[index];
                      final isDark = Theme.of(context).brightness == Brightness.dark;
                      return SellinkEntrance(
                        delayMs: (index * 55).clamp(0, 320),
                        child: Container(
                          width: 98,
                          margin: const EdgeInsets.symmetric(horizontal: 5),
                          child: SellinkTapScale(
                            onTap: () {
                              Get.toNamed(
                                Routes.STORES,
                                arguments: {
                                  'categoryId': category['id'],
                                  'categoryName': category['nameAr']
                                },
                              );
                            },
                            child: Container(
                              padding: const EdgeInsets.fromLTRB(8, 8, 8, 8),
                              decoration: BoxDecoration(
                                color: Theme.of(context).cardColor,
                                borderRadius: BorderRadius.circular(18),
                                border: Border.all(
                                  color: isDark
                                      ? Colors.white.withValues(alpha: 0.08)
                                      : const Color(0xFFE2E8F0),
                                ),
                                boxShadow: [
                                  BoxShadow(
                                    color: const Color(0xFF059669).withValues(alpha: 0.06),
                                    blurRadius: 10,
                                    offset: const Offset(0, 4),
                                  ),
                                ],
                              ),
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  CategoryImage(
                                    imageUrl: category['image']?.toString(),
                                    width: 68,
                                    height: 68,
                                    borderRadius: 14,
                                    fallbackIconSize: 28,
                                  ),
                                  const SizedBox(height: 8),
                                  Text(
                                    category['nameAr'] ?? 'قسم',
                                    textAlign: TextAlign.center,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w700,
                                      height: 1.2,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),

              // مساحة الإعلانات (Banner)
              Container(
                height: 160,
                margin: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(20),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withOpacity(0.1),
                      blurRadius: 10,
                      offset: const Offset(0, 5),
                    ),
                  ],
                  image: DecorationImage(
                    image: resolveSellinkImageProvider(
                      homeController.ads.isNotEmpty
                          ? (homeController.ads[0]['image']?.toString() ?? '')
                          : 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?q=80&w=2070&auto=format&fit=crop',
                    ),
                    fit: BoxFit.cover,
                  ),
                ),
                child: Container(
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(20),
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [
                        Colors.transparent,
                        Colors.black.withOpacity(0.7),
                      ],
                    ),
                  ),
                  alignment: Alignment.bottomRight,
                  padding: const EdgeInsets.all(16),
                  child: const Text(
                    'عروض حصرية تصل إلى 50%',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 20,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ),



              // العروض الترويجية
              Obx(() {
                if (homeController.offers.isEmpty) {
                  return const SizedBox.shrink();
                }

                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
                      child: Text(
                        'العروض الترويجية',
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                    SizedBox(
                      height: 140,
                      child: ListView.builder(
                        scrollDirection: Axis.horizontal,
                        padding: const EdgeInsets.symmetric(horizontal: 8),
                        itemCount: homeController.offers.length,
                        itemBuilder: (context, index) {
                          final offer = homeController.offers[index];
                          final store = offer['store'] ?? {};
                          final isPercentage = offer['discountType'] == 'percentage';
                          
                          return Container(
                            width: 280,
                            margin: const EdgeInsets.symmetric(horizontal: 8),
                            child: Card(
                              elevation: 3,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(16),
                              ),
                              child: Container(
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(16),
                                  gradient: LinearGradient(
                                    colors: [Colors.orange.shade400, Colors.red.shade500],
                                    begin: Alignment.topLeft,
                                    end: Alignment.bottomRight,
                                  ),
                                ),
                                padding: const EdgeInsets.all(16),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Expanded(
                                          child: Text(
                                            offer['title'] ?? '',
                                            style: const TextStyle(
                                              color: Colors.white,
                                              fontSize: 16,
                                              fontWeight: FontWeight.bold,
                                            ),
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                          ),
                                        ),
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                          decoration: BoxDecoration(
                                            color: Colors.white.withOpacity(0.2),
                                            borderRadius: BorderRadius.circular(8),
                                          ),
                                          child: Text(
                                            'خصم ${offer['discountValue']}${isPercentage ? '%' : ' ريال'}',
                                            style: const TextStyle(
                                              color: Colors.white,
                                              fontSize: 12,
                                              fontWeight: FontWeight.bold,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                    Text(
                                      offer['description'] ?? '',
                                      style: TextStyle(
                                        color: Colors.white.withOpacity(0.9),
                                        fontSize: 12,
                                      ),
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Text(
                                          store['nameAr'] ?? '',
                                          style: const TextStyle(
                                            color: Colors.white,
                                            fontSize: 12,
                                            fontWeight: FontWeight.bold,
                                          ),
                                        ),
                                        ElevatedButton(
                                          onPressed: () {
                                            Get.toNamed(
                                              '/store-details',
                                              arguments: {'slug': store['slug'], 'storeId': offer['storeId']},
                                            );
                                          },
                                          style: ElevatedButton.styleFrom(
                                            backgroundColor: Colors.white,
                                            foregroundColor: Colors.red.shade600,
                                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                            shape: RoundedRectangleBorder(
                                              borderRadius: BorderRadius.circular(8),
                                            ),
                                          ),
                                          child: const Text('تسوق الآن', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                    const SizedBox(height: 16),
                  ],
                );
              }),

              // المتاجر المميزة
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16.0),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'المتاجر المميزة',
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    TextButton(
                      onPressed: () => Get.toNamed(Routes.STORES), 
                      child: const Text('عرض الكل')
                    ),
                  ],
                ),
              ),
              if (homeController.featuredStores.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
                  child: Text(
                    'لا توجد متاجر مميزة حالياً',
                    style: TextStyle(color: Color(0xFF64748B)),
                  ),
                )
              else
                SizedBox(
                  height: 185,
                  child: ListView.builder(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    itemCount: homeController.featuredStores.length,
                    itemBuilder: (context, index) {
                      final store = homeController.featuredStores[index];
                      return SellinkScrollFadeItem(
                        index: index,
                        child: Container(
                          width: 145,
                          margin: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                          child: SellinkTapScale(
                            onTap: () {
                              Get.toNamed(
                                '/store-details',
                                arguments: {'slug': store['slug'], 'storeId': store['id']},
                              );
                            },
                            child: Card(
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(16),
                              ),
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  CategoryImage(
                                    imageUrl: (store['logo'] ?? store['cover'])?.toString(),
                                    width: 66,
                                    height: 66,
                                    borderRadius: 33,
                                    fallbackIconSize: 30,
                                  ),
                                  const SizedBox(height: 12),
                                  Padding(
                                    padding: const EdgeInsets.symmetric(horizontal: 8.0),
                                    child: Text(
                                      store['nameAr'] ?? 'اسم المتجر',
                                      style: const TextStyle(fontWeight: FontWeight.bold),
                                      textAlign: TextAlign.center,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      const Icon(Icons.star, color: Colors.amber, size: 14),
                                      const SizedBox(width: 4),
                                      Text(
                                        store['rating']?.toString() ?? '5.0',
                                        style: const TextStyle(fontSize: 12, color: Colors.grey),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
              
              const SizedBox(height: 16),

              // المنتجات المميزة (5 نجوم)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16.0),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'المنتجات المميزة',
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    TextButton(
                      onPressed: () {
                        // الانتقال لصفحة المنتجات (يمكن إضافتها لاحقاً)
                      }, 
                      child: const Text('عرض الكل')
                    ),
                  ],
                ),
              ),
              if (homeController.featuredProducts.isEmpty)
                const Padding(
                  padding: EdgeInsets.all(16.0),
                  child: Center(child: Text('لا توجد منتجات مميزة حالياً')),
                )
              else
                SizedBox(
                  height: 200,
                  child: ListView.builder(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    itemCount: homeController.featuredProducts.length,
                    itemBuilder: (context, index) {
                      final product = homeController.featuredProducts[index];
                      return SellinkScrollFadeItem(
                        index: index,
                        child: SellinkTapScale(
                          onTap: () {
                            Get.toNamed(
                              '/product-details',
                              arguments: {'productId': product['id']},
                            );
                          },
                          child: Container(
                            width: 150,
                            margin: const EdgeInsets.symmetric(horizontal: 8),
                            child: Card(
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  // صورة المنتج
                                  Expanded(
                                    child: Container(
                                      decoration: BoxDecoration(
                                        color: Colors.grey[200],
                                        borderRadius: const BorderRadius.vertical(
                                          top: Radius.circular(12),
                                        ),
                                        image: product['images'] != null && product['images'].isNotEmpty
                                            ? DecorationImage(
                                                image: resolveSellinkImageProvider(
                                                  product['images'][0].toString(),
                                                ),
                                                fit: BoxFit.cover,
                                              )
                                            : null,
                                      ),
                                      child: product['images'] == null || product['images'].isEmpty
                                          ? const Center(
                                              child: Icon(Icons.image, color: Colors.grey),
                                            )
                                          : null,
                                    ),
                                  ),
                                  Padding(
                                    padding: const EdgeInsets.all(8.0),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          product['name'] ?? 'اسم المنتج',
                                          style: const TextStyle(fontWeight: FontWeight.bold),
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                        ),
                                        const SizedBox(height: 4),
                                        Row(
                                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                          children: [
                                            Text(
                                              '${product['price']} ريال',
                                              style: const TextStyle(
                                                color: Color(0xFF059669),
                                                fontWeight: FontWeight.bold,
                                                fontSize: 12,
                                              ),
                                            ),
                                            Row(
                                              children: [
                                                const Icon(Icons.star, color: Colors.amber, size: 12),
                                                Text(
                                                  product['rating']?.toString() ?? '5.0',
                                                  style: const TextStyle(fontSize: 10),
                                                ),
                                              ],
                                            ),
                                          ],
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
              const SizedBox(height: 20),
            ],
          ),
        ),
      );
    }),
    );
  }
}

class _StorefrontSearchDelegate extends SearchDelegate<void> {
  final HomeController homeController;
  String _selectedSort = 'rating';
  String? _selectedCategoryId;
  String _minPrice = '';
  String _maxPrice = '';
  String _lastRequestedKey = '';

  _StorefrontSearchDelegate(this.homeController)
      : super(searchFieldLabel: 'ابحث عن منتج أو متجر...');

  void _triggerSearchIfNeeded() {
    final key = '$query|$_selectedSort|${_selectedCategoryId ?? ''}|$_minPrice|$_maxPrice';
    if (key == _lastRequestedKey) return;
    _lastRequestedKey = key;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      homeController.searchCatalog(
        query: query,
        sort: _selectedSort,
        categoryId: _selectedCategoryId,
        minPrice: _minPrice,
        maxPrice: _maxPrice,
      );
    });
  }

  void _openPriceFilter(BuildContext context, VoidCallback onApplied) {
    final minCtrl = TextEditingController(text: _minPrice);
    final maxCtrl = TextEditingController(text: _maxPrice);
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('تصفية حسب السعر'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: minCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'أقل سعر (ريال)'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: maxCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'أعلى سعر (ريال)'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () {
              _minPrice = '';
              _maxPrice = '';
              _lastRequestedKey = '';
              Navigator.pop(ctx);
              onApplied();
            },
            child: const Text('مسح'),
          ),
          ElevatedButton(
            onPressed: () {
              _minPrice = minCtrl.text.trim();
              _maxPrice = maxCtrl.text.trim();
              _lastRequestedKey = '';
              Navigator.pop(ctx);
              onApplied();
            },
            child: const Text('تطبيق'),
          ),
        ],
      ),
    );
  }

  @override
  List<Widget>? buildActions(BuildContext context) {
    return [
      IconButton(
        icon: const Icon(Icons.tune),
        tooltip: 'تصفية السعر',
        onPressed: () => _openPriceFilter(context, () {
          query = query;
          showResults(context);
        }),
      ),
      if (query.isNotEmpty)
        IconButton(
          icon: const Icon(Icons.clear),
          onPressed: () {
            query = '';
            _lastRequestedKey = '';
          },
        ),
    ];
  }

  @override
  Widget? buildLeading(BuildContext context) {
    return IconButton(
      icon: const Icon(Icons.arrow_back),
      onPressed: () => close(context, null),
    );
  }

  @override
  Widget buildResults(BuildContext context) => _buildMatches(context);

  @override
  Widget buildSuggestions(BuildContext context) => _buildMatches(context);

  Widget _buildMatches(BuildContext context) {
    _triggerSearchIfNeeded();

    const sortOptions = [
      {'id': 'rating', 'label': 'الأعلى تقييماً'},
      {'id': 'price_asc', 'label': 'الأقل سعراً'},
      {'id': 'price_desc', 'label': 'الأعلى سعراً'},
      {'id': 'sales', 'label': 'الأكثر مبيعاً'},
      {'id': 'latest', 'label': 'الأحدث'},
    ];

    return StatefulBuilder(
      builder: (context, setState) {
        return Column(
          children: [
            SizedBox(
              height: 48,
              child: ListView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                children: sortOptions.map((opt) {
                  final selected = _selectedSort == opt['id'];
                  return Padding(
                    padding: const EdgeInsets.only(left: 8),
                    child: ChoiceChip(
                      label: Text(opt['label']!),
                      selected: selected,
                      selectedColor: const Color(0xFF059669).withValues(alpha: 0.16),
                      onSelected: (_) {
                        setState(() {
                          _selectedSort = opt['id']!;
                          _lastRequestedKey = '';
                        });
                      },
                    ),
                  );
                }).toList(),
              ),
            ),
            Expanded(
              child: Obx(() {
                if (homeController.isSearching.value) {
                  return const Center(
                    child: CircularProgressIndicator(color: Color(0xFF059669)),
                  );
                }

                final matchedProducts = homeController.searchProducts;
                final matchedStores = homeController.searchStores;

                if (matchedProducts.isEmpty && matchedStores.isEmpty) {
                  return const Center(
                    child: Text(
                      'لا توجد نتائج مطابقة للبحث',
                      style: TextStyle(color: Color(0xFF64748B), fontSize: 16),
                    ),
                  );
                }

                return ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    if (matchedStores.isNotEmpty) ...[
                      const Text(
                        'المتاجر',
                        style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                      ),
                      const SizedBox(height: 8),
                      ...matchedStores.map((store) => Card(
                            margin: const EdgeInsets.only(bottom: 8),
                            child: ListTile(
                              leading: const CircleAvatar(
                                backgroundColor: Color(0x1A059669),
                                child: Icon(Icons.storefront, color: Color(0xFF059669)),
                              ),
                              title: Text(store['nameAr'] ?? 'متجر'),
                              subtitle: Text(
                                store['category']?['nameAr'] ?? '',
                                style: const TextStyle(fontSize: 12),
                              ),
                              onTap: () {
                                Get.toNamed(
                                  Routes.STORE_DETAILS,
                                  arguments: {'slug': store['slug'], 'storeId': store['id']},
                                );
                              },
                            ),
                          )),
                      const SizedBox(height: 16),
                    ],
                    if (matchedProducts.isNotEmpty) ...[
                      const Text(
                        'المنتجات',
                        style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                      ),
                      const SizedBox(height: 8),
                      ...matchedProducts.map((product) => Card(
                            margin: const EdgeInsets.only(bottom: 8),
                            child: ListTile(
                              leading: const CircleAvatar(
                                backgroundColor: Color(0x1A059669),
                                child: Icon(Icons.shopping_bag_outlined, color: Color(0xFF059669)),
                              ),
                              title: Text(product['name'] ?? 'منتج'),
                              subtitle: Text(
                                '${product['price']} ريال${product['store']?['nameAr'] != null ? ' • ${product['store']['nameAr']}' : ''}',
                                style: const TextStyle(
                                  color: Color(0xFF059669),
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              onTap: () {
                                Get.toNamed(
                                  Routes.PRODUCT_DETAILS,
                                  arguments: {'productId': product['id']},
                                );
                              },
                            ),
                          )),
                    ],
                  ],
                );
              }),
            ),
          ],
        );
      },
    );
  }
}

class _AllCategoriesSheet extends StatelessWidget {
  final List categories;

  const _AllCategoriesSheet({required this.categories});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return DraggableScrollableSheet(
      initialChildSize: 0.72,
      minChildSize: 0.45,
      maxChildSize: 0.92,
      expand: false,
      builder: (context, scrollController) {
        return Container(
          decoration: BoxDecoration(
            color: Theme.of(context).scaffoldBackgroundColor,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          ),
          child: Column(
            children: [
              const SizedBox(height: 10),
              Container(
                width: 44,
                height: 4,
                decoration: BoxDecoration(
                  color: Colors.grey.withValues(alpha: 0.35),
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'جميع الأقسام',
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                    ),
                    TextButton(
                      onPressed: () {
                        Navigator.pop(context);
                        Get.toNamed(Routes.STORES);
                      },
                      child: const Text('كل المتاجر'),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: GridView.builder(
                  controller: scrollController,
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 3,
                    childAspectRatio: 0.84,
                    crossAxisSpacing: 12,
                    mainAxisSpacing: 12,
                  ),
                  itemCount: categories.length,
                  itemBuilder: (context, index) {
                    final category = categories[index];
                    return Material(
                      color: Theme.of(context).cardColor,
                      borderRadius: BorderRadius.circular(18),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(18),
                        onTap: () {
                          Navigator.pop(context);
                          Get.toNamed(
                            Routes.STORES,
                            arguments: {
                              'categoryId': category['id'],
                              'categoryName': category['nameAr']
                            },
                          );
                        },
                        child: Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(
                              color: isDark
                                  ? Colors.white.withValues(alpha: 0.08)
                                  : const Color(0xFFE2E8F0),
                            ),
                          ),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              CategoryImage(
                                imageUrl: category['image']?.toString(),
                                width: 64,
                                height: 64,
                                borderRadius: 14,
                                fallbackIconSize: 28,
                              ),
                              const SizedBox(height: 8),
                              Text(
                                category['nameAr'] ?? 'قسم',
                                textAlign: TextAlign.center,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  height: 1.2,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
