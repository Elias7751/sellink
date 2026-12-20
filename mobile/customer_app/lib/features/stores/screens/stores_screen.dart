import 'dart:async';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import '../controllers/store_controller.dart';
import '../../home/controllers/home_controller.dart';
import '../../../core/widgets/category_image.dart';
import '../../../core/widgets/sellink_ui_effects.dart';
import '../../../routes/app_pages.dart';

class StoresScreen extends StatefulWidget {
  const StoresScreen({super.key});

  @override
  State<StoresScreen> createState() => _StoresScreenState();
}

class _StoresScreenState extends State<StoresScreen> {
  final StoreController storeController = Get.put(StoreController());
  final TextEditingController _searchController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  Timer? _searchDebounce;
  String? _selectedCategoryId;
  String _selectedCategoryName = 'المتاجر';

  @override
  void initState() {
    super.initState();
    final args = Get.arguments as Map<String, dynamic>?;
    _selectedCategoryId = args?['categoryId']?.toString();
    _selectedCategoryName = args?['categoryName']?.toString() ?? 'المتاجر';

    _scrollController.addListener(_onScroll);

    WidgetsBinding.instance.addPostFrameCallback((_) {
      storeController.fetchStores(categoryId: _selectedCategoryId);
    });
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    final pos = _scrollController.position;
    if (pos.pixels >= pos.maxScrollExtent - 240) {
      storeController.loadMoreStores();
    }
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  void _selectCategory(String? categoryId, String categoryName) {
    setState(() {
      _selectedCategoryId = categoryId;
      _selectedCategoryName = categoryName;
    });
    storeController.fetchStores(
      categoryId: _selectedCategoryId,
      search: _searchController.text.trim(),
    );
  }

  void _onSearchChanged(String value) {
    _searchDebounce?.cancel();
    _searchDebounce = Timer(const Duration(milliseconds: 350), () {
      if (!mounted) return;
      storeController.fetchStores(
        search: value.trim(),
        categoryId: _selectedCategoryId,
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final categories = Get.isRegistered<HomeController>()
        ? Get.find<HomeController>().categories
        : [];

    return Scaffold(
      appBar: AppBar(
        title: Text(_selectedCategoryName),
        bottom: PreferredSize(
          preferredSize: Size.fromHeight(categories.isNotEmpty ? 112 : 60),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12.0, vertical: 6.0),
                child: TextField(
                  controller: _searchController,
                  onChanged: _onSearchChanged,
                  decoration: InputDecoration(
                    hintText: 'ابحث عن متجر...',
                    prefixIcon: const Icon(Icons.search),
                    filled: true,
                    fillColor: Colors.white,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide.none,
                    ),
                    contentPadding: const EdgeInsets.symmetric(vertical: 0),
                  ),
                  onSubmitted: (value) {
                    _searchDebounce?.cancel();
                    storeController.fetchStores(
                      search: value,
                      categoryId: _selectedCategoryId,
                    );
                  },
                ),
              ),
              if (categories.isNotEmpty)
                SizedBox(
                  height: 46,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.fromLTRB(12, 0, 12, 8),
                    children: [
                      Padding(
                        padding: const EdgeInsets.only(left: 8),
                        child: ChoiceChip(
                          label: const Text('الكل'),
                          selected: _selectedCategoryId == null,
                          selectedColor: const Color(0xFF059669).withValues(alpha: 0.16),
                          onSelected: (_) => _selectCategory(null, 'المتاجر'),
                        ),
                      ),
                      ...categories.map((cat) {
                        final id = cat['id']?.toString();
                        final name = cat['nameAr']?.toString() ?? 'قسم';
                        final isSelected = _selectedCategoryId == id;
                        return Padding(
                          padding: const EdgeInsets.only(left: 8),
                          child: ChoiceChip(
                            avatar: cat['image'] != null && cat['image'].toString().trim().isNotEmpty
                                ? CategoryImage(
                                    imageUrl: cat['image']?.toString(),
                                    width: 22,
                                    height: 22,
                                    borderRadius: 99,
                                    fallbackIconSize: 14,
                                  )
                                : null,
                            label: Text(name),
                            selected: isSelected,
                            selectedColor: const Color(0xFF059669).withValues(alpha: 0.16),
                            onSelected: (_) => _selectCategory(id, name),
                          ),
                        );
                      }),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
      body: Obx(() {
        return AnimatedSwitcher(
          duration: const Duration(milliseconds: 240),
          child: storeController.isLoading.value
              ? const SellinkStoresGridSkeleton(key: ValueKey('stores_skeleton'))
              : storeController.stores.isEmpty
                  ? const Center(
                      key: ValueKey('stores_empty'),
                      child: Text('لا توجد متاجر مطابقة للبحث'),
                    )
                  : RefreshIndicator(
                      key: const ValueKey('stores_list'),
                      onRefresh: () => storeController.fetchStores(
                        categoryId: _selectedCategoryId,
                        search: _searchController.text.trim(),
                      ),
                      color: const Color(0xFF059669),
                      child: CustomScrollView(
                        controller: _scrollController,
                        physics: const AlwaysScrollableScrollPhysics(),
                        slivers: [
                          SliverPadding(
                            padding: const EdgeInsets.all(16),
                            sliver: SliverGrid(
                              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                                crossAxisCount: 2,
                                childAspectRatio: 0.75,
                                crossAxisSpacing: 16,
                                mainAxisSpacing: 16,
                              ),
                              delegate: SliverChildBuilderDelegate(
                                (context, index) {
                                  final store = storeController.stores[index];
                                  return SellinkScrollFadeItem(
                                    index: index,
                                    child: SellinkTapScale(
                                      onTap: () {
                                        Get.toNamed(
                                          Routes.STORE_DETAILS,
                                          arguments: {'slug': store['slug'], 'storeId': store['id']},
                                        );
                                      },
                                      child: Card(
                                        elevation: 1.5,
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(16),
                                        ),
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Expanded(
                                              flex: 3,
                                              child: (store['cover'] != null && store['cover'].toString().trim().isNotEmpty) ||
                                                      (store['logo'] != null && store['logo'].toString().trim().isNotEmpty)
                                                  ? ClipRRect(
                                                      borderRadius: const BorderRadius.vertical(
                                                        top: Radius.circular(16),
                                                      ),
                                                      child: SizedBox.expand(
                                                        child: CategoryImage(
                                                          imageUrl: (store['cover'] ?? store['logo'])?.toString(),
                                                          width: double.infinity,
                                                          height: double.infinity,
                                                          borderRadius: 0,
                                                          fallbackIconSize: 36,
                                                        ),
                                                      ),
                                                    )
                                                  : Container(
                                                      decoration: BoxDecoration(
                                                        color: const Color(0xFF059669).withValues(alpha: 0.1),
                                                        borderRadius: const BorderRadius.vertical(
                                                          top: Radius.circular(16),
                                                        ),
                                                      ),
                                                      child: const Center(
                                                        child: Icon(Icons.storefront, size: 40, color: Color(0xFF059669)),
                                                      ),
                                                    ),
                                            ),
                                            Expanded(
                                              flex: 4,
                                              child: Padding(
                                                padding: const EdgeInsets.all(12.0),
                                                child: Column(
                                                  crossAxisAlignment: CrossAxisAlignment.start,
                                                  children: [
                                                    Text(
                                                      store['nameAr'] ?? 'اسم المتجر',
                                                      style: const TextStyle(
                                                        fontSize: 14,
                                                        fontWeight: FontWeight.bold,
                                                      ),
                                                      maxLines: 1,
                                                      overflow: TextOverflow.ellipsis,
                                                    ),
                                                    const SizedBox(height: 4),
                                                    Row(
                                                      children: [
                                                        const Icon(Icons.star, color: Colors.amber, size: 14),
                                                        const SizedBox(width: 4),
                                                        Text(
                                                          store['rating']?.toString() ?? '5.0',
                                                          style: const TextStyle(fontSize: 12),
                                                        ),
                                                      ],
                                                    ),
                                                    const Spacer(),
                                                    Text(
                                                      store['description'] ?? 'وصف المتجر',
                                                      style: TextStyle(color: Colors.grey[600], fontSize: 11),
                                                      maxLines: 2,
                                                      overflow: TextOverflow.ellipsis,
                                                    ),
                                                    const SizedBox(height: 8),
                                                    Row(
                                                      children: [
                                                        const Icon(Icons.location_on, size: 12, color: Colors.grey),
                                                        const SizedBox(width: 2),
                                                        Expanded(
                                                          child: Text(
                                                            '${store['city']?['nameAr'] ?? ''}',
                                                            style: const TextStyle(color: Colors.grey, fontSize: 10),
                                                            maxLines: 1,
                                                            overflow: TextOverflow.ellipsis,
                                                          ),
                                                        ),
                                                      ],
                                                    ),
                                                  ],
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  );
                                },
                                childCount: storeController.stores.length,
                              ),
                            ),
                          ),
                          if (storeController.isLoadingMore.value)
                            const SliverToBoxAdapter(
                              child: Padding(
                                padding: EdgeInsets.fromLTRB(16, 4, 16, 24),
                                child: Center(
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      SizedBox(
                                        width: 18,
                                        height: 18,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          color: Color(0xFF059669),
                                        ),
                                      ),
                                      SizedBox(width: 10),
                                      Text(
                                        'جاري تحميل المزيد...',
                                        style: TextStyle(fontSize: 13, color: Color(0xFF64748B)),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
        );
      }),
    );
  }
}
