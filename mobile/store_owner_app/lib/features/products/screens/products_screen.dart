import 'dart:async';
import 'dart:convert';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import '../controllers/product_controller.dart';
import '../../auth/controllers/auth_controller.dart';
import '../../../core/network/api_client.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/sellink_ui_effects.dart';
import '../../../routes/app_pages.dart';

class ProductsScreen extends StatefulWidget {
  const ProductsScreen({super.key});

  @override
  State<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends State<ProductsScreen> {
  final ProductController productController = Get.put(ProductController());
  final AuthController authController = Get.find<AuthController>();
  final ScrollController _scrollController = ScrollController();
  Timer? _searchDebounce;
  String _searchQuery = '';
  String _stockFilter = 'all'; // all | low | out

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    if (_scrollController.position.extentAfter < 300) {
      productController.loadMoreProducts();
    }
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {

    void showBlockedDialog(String title, String message) {
      Get.dialog(
        AlertDialog(
          title: Text(title),
          content: Text(message, style: const TextStyle(fontSize: 15)),
          actions: [
            TextButton(
              onPressed: () => Get.back(),
              child: const Text('حسناً'),
            ),
          ],
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('إدارة المنتجات')),
      body: Column(
        children: [
          // شريط البحث + فلاتر المخزون + حالة الحد الأقصى
          Container(
            color: Theme.of(context).cardTheme.color ?? AppTheme.surfaceWhite,
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
            child: Column(
              children: [
                TextField(
                  onChanged: (val) {
                    setState(() => _searchQuery = val.trim().toLowerCase());
                    _searchDebounce?.cancel();
                    _searchDebounce = Timer(const Duration(milliseconds: 350), () {
                      productController.fetchMyProducts(
                        search: _searchQuery,
                        stockFilter: _stockFilter,
                      );
                    });
                  },
                  decoration: InputDecoration(
                    hintText: 'ابحث باسم المنتج...',
                    prefixIcon: const Icon(Icons.search, color: AppTheme.textMuted),
                    filled: true,
                    fillColor: AppTheme.backgroundLight,
                    contentPadding: const EdgeInsets.symmetric(vertical: 10, horizontal: 14),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: const BorderSide(color: AppTheme.borderSubtle),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: const BorderSide(color: AppTheme.borderSubtle),
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      ChoiceChip(
                        label: const Text('الكل'),
                        selected: _stockFilter == 'all',
                        onSelected: (_) {
                          setState(() => _stockFilter = 'all');
                          productController.fetchMyProducts(search: _searchQuery, stockFilter: 'all');
                        },
                        selectedColor: AppTheme.primaryCyan.withValues(alpha: 0.14),
                      ),
                      const SizedBox(width: 8),
                      ChoiceChip(
                        label: const Text('قارب على النفاد (≤ 5)'),
                        selected: _stockFilter == 'low',
                        onSelected: (_) {
                          setState(() => _stockFilter = 'low');
                          productController.fetchMyProducts(search: _searchQuery, stockFilter: 'low');
                        },
                        selectedColor: const Color(0xFFD97706).withValues(alpha: 0.14),
                      ),
                      const SizedBox(width: 8),
                      ChoiceChip(
                        label: const Text('نفد المخزون (0)'),
                        selected: _stockFilter == 'out',
                        onSelected: (_) {
                          setState(() => _stockFilter = 'out');
                          productController.fetchMyProducts(search: _searchQuery, stockFilter: 'out');
                        },
                        selectedColor: const Color(0xFFDC2626).withValues(alpha: 0.14),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const Divider(height: 1, color: AppTheme.borderSubtle),

          // شريط تنبيه الصلاحيات والحد الأقصى للمنتجات
          Obx(() {
            final store = authController.currentStore;
            final capabilities = store['capabilities'] is Map ? store['capabilities'] as Map : {};
            final bool canAdd = capabilities['canAddProducts'] != false;
            final int maxProducts = int.tryParse(store['maxProducts']?.toString() ?? '100') ?? 100;
            final int count = productController.totalCount.value > 0
                ? productController.totalCount.value
                : productController.myProducts.length;
            final bool reachedLimit = maxProducts > 0 && count >= maxProducts;

            if (!canAdd || reachedLimit) {
              return Container(
                width: double.infinity,
                margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFFEF3C7),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFF59E0B)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.warning_amber_rounded, color: Color(0xFFB45309)),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        !canAdd
                            ? 'تم إيقاف صلاحية إضافة منتجات جديدة من قِبل الإدارة.'
                            : 'وصلت للحد الأقصى للمنتجات ($count / $maxProducts). تواصل مع الإدارة أو رقّ باقتك.',
                        style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF92400E)),
                      ),
                    ),
                  ],
                ),
              );
            }
            return const SizedBox.shrink();
          }),

          Expanded(
            child: RefreshIndicator(
              onRefresh: () => productController.fetchMyProducts(),
              color: AppTheme.primaryCyan,
              child: Obx(() {
                if (productController.isLoading.value) {
                  return const SellinkListSkeleton();
                }

                final filteredProducts = productController.myProducts.where((p) {
                  final name = (p['name'] ?? '').toString().toLowerCase();
                  final matchesSearch = _searchQuery.isEmpty || name.contains(_searchQuery);
                  if (!matchesSearch) return false;
                  final stock = int.tryParse(p['stock']?.toString() ?? '0') ?? 0;
                  if (_stockFilter == 'low') return stock > 0 && stock <= 5;
                  if (_stockFilter == 'out') return stock <= 0;
                  return true;
                }).toList();

                if (filteredProducts.isEmpty) {
                  return ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    children: [
                      const SizedBox(height: 130),
                      Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(Icons.inventory_2_outlined, size: 76, color: AppTheme.greyColor.withOpacity(0.6)),
                            const SizedBox(height: 14),
                            Text(
                              _searchQuery.isEmpty ? 'لا توجد منتجات مضافة' : 'لا توجد منتجات مطابقة للبحث',
                              style: const TextStyle(fontSize: 17, color: AppTheme.textMuted, fontWeight: FontWeight.w600),
                            ),
                          ],
                        ),
                      ),
                    ],
                  );
                }

                return ListView.builder(
                  controller: _scrollController,
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.all(16),
                  itemCount: filteredProducts.length +
                      (productController.isLoadingMore.value ? 1 : 0),
                  itemBuilder: (context, index) {
                    if (index >= filteredProducts.length) {
                      return const Padding(
                        padding: EdgeInsets.symmetric(vertical: 16),
                        child: Center(
                          child: SizedBox(
                            width: 24,
                            height: 24,
                            child: CircularProgressIndicator(
                              strokeWidth: 2.5,
                              color: AppTheme.primaryCyan,
                            ),
                          ),
                        ),
                      );
                    }
                    final product = filteredProducts[index];
                    final List<dynamic>? images = product['images'] is List ? product['images'] : null;
                    final String? firstImage = (images != null && images.isNotEmpty) ? images.first?.toString() : null;
                    final bool isActive = product['status'] == 'active';

                    return SellinkScrollFadeItem(
                      index: index,
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 12),
                        decoration: BoxDecoration(
                          color: Theme.of(context).cardTheme.color ?? AppTheme.surfaceWhite,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: Theme.of(context).brightness == Brightness.dark
                                ? const Color(0xFF334155)
                                : AppTheme.borderSubtle,
                          ),
                        ),
                        child: ListTile(
                          contentPadding: const EdgeInsets.all(10),
                          leading: ClipRRect(
                            borderRadius: BorderRadius.circular(10),
                            child: Container(
                              width: 62,
                              height: 62,
                              color: AppTheme.backgroundLight,
                              child: _buildProductThumb(firstImage),
                            ),
                          ),
                          title: Text(
                            product['name'] ?? 'اسم المنتج',
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 14.5,
                              color: Theme.of(context).brightness == Brightness.dark
                                  ? Colors.white
                                  : AppTheme.textDark,
                            ),
                          ),
                          subtitle: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const SizedBox(height: 4),
                              Row(
                                children: [
                                  Text(
                                    '${product['price']} ريال',
                                    style: const TextStyle(
                                      color: AppTheme.primaryCyan,
                                      fontWeight: FontWeight.bold,
                                      fontSize: 14,
                                    ),
                                  ),
                                  const SizedBox(width: 10),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                    decoration: BoxDecoration(
                                      color: (isActive ? AppTheme.primaryCyan : const Color(0xFFDC2626)).withOpacity(0.1),
                                      borderRadius: BorderRadius.circular(999),
                                    ),
                                    child: Text(
                                      isActive ? 'نشط' : 'غير نشط',
                                      style: TextStyle(
                                        color: isActive ? AppTheme.primaryCyan : const Color(0xFFDC2626),
                                        fontSize: 11,
                                        fontWeight: FontWeight.bold,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  const Icon(Icons.inventory_outlined, size: 14, color: AppTheme.textMuted),
                                  const SizedBox(width: 4),
                                  Text(
                                    'المخزون: ${product['stock'] ?? 0}',
                                    style: const TextStyle(fontSize: 12, color: AppTheme.textMuted),
                                  ),
                                  const SizedBox(width: 12),
                                  const Icon(Icons.shopping_bag_outlined, size: 14, color: AppTheme.textMuted),
                                  const SizedBox(width: 4),
                                  Text(
                                    'المبيعات: ${product['salesCount'] ?? 0}',
                                    style: const TextStyle(fontSize: 12, color: AppTheme.textMuted),
                                  ),
                                  const SizedBox(width: 12),
                                  const Icon(Icons.remove_red_eye_outlined, size: 14, color: AppTheme.textMuted),
                                  const SizedBox(width: 4),
                                  Text(
                                    '${product['viewsCount'] ?? 0}',
                                    style: const TextStyle(fontSize: 12, color: AppTheme.textMuted),
                                  ),
                                ],
                              ),
                            ],
                          ),
                          trailing: PopupMenuButton<String>(
                            onSelected: (value) {
                              final isPending = authController.currentStore['status'] == 'pending';
                              if (isPending) {
                                showBlockedDialog(
                                  'حسابك قيد المراجعة',
                                  'عذراً، يجب موافقة الإدارة على متجرك أولاً لتتمكن من إضافة أو تعديل المنتجات.',
                                );
                                return;
                              }

                              if (value == 'edit') {
                                Get.toNamed(
                                  Routes.ADD_EDIT_PRODUCT,
                                  arguments: {'product': product},
                                );
                              } else if (value == 'quick_stock') {
                                _showQuickStockDialog(
                                  context,
                                  productController,
                                  product,
                                );
                              } else if (value == 'duplicate') {
                                productController.duplicateProduct(
                                  Map<String, dynamic>.from(product),
                                );
                              } else if (value == 'delete') {
                                _showDeleteDialog(
                                  context,
                                  productController,
                                  product['id'],
                                );
                              }
                            },
                            itemBuilder: (BuildContext context) => const <PopupMenuEntry<String>>[
                              PopupMenuItem<String>(
                                value: 'quick_stock',
                                child: Row(
                                  children: [
                                    Icon(Icons.bolt_outlined, color: Color(0xFF059669), size: 18),
                                    SizedBox(width: 8),
                                    Text('تعديل سريع (السعر والمخزون)'),
                                  ],
                                ),
                              ),
                              PopupMenuItem<String>(
                                value: 'duplicate',
                                child: Row(
                                  children: [
                                    Icon(Icons.copy_outlined, color: Color(0xFF0F172A), size: 18),
                                    SizedBox(width: 8),
                                    Text('نسخ المنتج'),
                                  ],
                                ),
                              ),
                              PopupMenuItem<String>(
                                value: 'edit',
                                child: Row(
                                  children: [
                                    Icon(Icons.edit_outlined, color: Color(0xFF2563EB), size: 18),
                                    SizedBox(width: 8),
                                    Text('تعديل'),
                                  ],
                                ),
                              ),
                              PopupMenuItem<String>(
                                value: 'delete',
                                child: Row(
                                  children: [
                                    Icon(Icons.delete_outline, color: Color(0xFFDC2626), size: 18),
                                    SizedBox(width: 8),
                                    Text('حذف'),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                );
              }),
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () {
          final store = authController.currentStore;
          final isPending = store['status'] == 'pending';
          final capabilities = store['capabilities'] is Map ? store['capabilities'] as Map : {};
          final bool canAdd = capabilities['canAddProducts'] != false;
          final int maxProducts = int.tryParse(store['maxProducts']?.toString() ?? '100') ?? 100;
          final int count = productController.myProducts.length;

          if (isPending) {
            showBlockedDialog(
              'حسابك قيد المراجعة',
              'عذراً، يجب موافقة الإدارة على متجرك أولاً لتتمكن من إضافة أو تعديل المنتجات.',
            );
          } else if (!canAdd) {
            showBlockedDialog(
              'صلاحية مقيدة',
              'تم إيقاف صلاحية إضافة المنتجات لهذا المتجر من قِبل الإدارة.',
            );
          } else if (maxProducts > 0 && count >= maxProducts) {
            showBlockedDialog(
              'الحد الأقصى للمنتجات',
              'لقد وصلت للحد الأقصى المسموح به ($maxProducts منتج). يرجى ترقية باقتك أو مراجعة الإدارة.',
            );
          } else {
            Get.toNamed(Routes.ADD_EDIT_PRODUCT);
          }
        },
        backgroundColor: AppTheme.primaryCyan,
        foregroundColor: Colors.white,
        child: const Icon(Icons.add),
      ),
    );
  }

  void _showQuickStockDialog(
    BuildContext context,
    ProductController controller,
    dynamic product,
  ) {
    final priceCtrl = TextEditingController(
      text: (product['price'] ?? 0).toString(),
    );
    final stockCtrl = TextEditingController(
      text: (product['stock'] ?? 0).toString(),
    );
    bool isActive = (product['status'] ?? 'active') == 'active';

    Get.dialog(
      StatefulBuilder(
        builder: (ctx, setState) => AlertDialog(
          title: Text('تعديل سريع: ${product['name'] ?? ''}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: priceCtrl,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(labelText: 'السعر (ريال)'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: stockCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'الكمية المتوفرة'),
              ),
              const SizedBox(height: 8),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('المنتج متاح للبيع'),
                value: isActive,
                activeThumbColor: AppTheme.primaryCyan,
                onChanged: (v) => setState(() => isActive = v),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Get.back(), child: const Text('إلغاء')),
            ElevatedButton(
              onPressed: () {
                final nextPrice = double.tryParse(priceCtrl.text.trim()) ??
                    (double.tryParse(product['price']?.toString() ?? '0') ?? 0);
                final nextStock = int.tryParse(stockCtrl.text.trim()) ?? 0;
                Get.back();
                controller.quickUpdateProduct(
                  product['id'].toString(),
                  stock: nextStock,
                  price: nextPrice,
                  status: isActive ? 'active' : 'hidden',
                );
              },
              style: ElevatedButton.styleFrom(backgroundColor: AppTheme.primaryCyan),
              child: const Text('حفظ'),
            ),
          ],
        ),
      ),
    );
  }

  void _showDeleteDialog(
    BuildContext context,
    ProductController controller,
    String productId,
  ) {
    Get.defaultDialog(
      title: 'تأكيد الحذف',
      middleText: 'هل أنت متأكد أنك تريد حذف هذا المنتج؟',
      textConfirm: 'حذف',
      textCancel: 'إلغاء',
      confirmTextColor: Colors.white,
      buttonColor: const Color(0xFFDC2626),
      onConfirm: () {
        Get.back();
        controller.deleteProduct(productId);
      },
    );
  }

  Widget _buildProductThumb(String? imageUrl) {
    if (imageUrl == null || imageUrl.trim().isEmpty) {
      return const Icon(Icons.image_outlined, color: AppTheme.textMuted);
    }

    final src = imageUrl.trim();
    if (src.startsWith('data:image')) {
      try {
        final commaIdx = src.indexOf(',');
        if (commaIdx != -1) {
          final bytes = base64Decode(src.substring(commaIdx + 1));
          return Image.memory(
            bytes,
            width: 56,
            height: 56,
            fit: BoxFit.cover,
            errorBuilder: (_, _, _) =>
                const Icon(Icons.broken_image_outlined, color: AppTheme.textMuted),
          );
        }
      } catch (_) {}
      return const Icon(Icons.broken_image_outlined, color: AppTheme.textMuted);
    }

    final resolved = ApiClient.resolveMediaUrl(src);
    if (resolved.startsWith('http')) {
      return CachedNetworkImage(
        imageUrl: resolved,
        width: 56,
        height: 56,
        fit: BoxFit.cover,
        memCacheWidth: 140,
        placeholder: (_, _) => const Center(
          child: SizedBox(
            width: 18,
            height: 18,
            child: CircularProgressIndicator(strokeWidth: 2, color: AppTheme.primaryCyan),
          ),
        ),
        errorWidget: (_, _, _) =>
            const Icon(Icons.broken_image_outlined, color: AppTheme.textMuted),
      );
    }

    return const Icon(Icons.image_outlined, color: AppTheme.textMuted);
  }
}
