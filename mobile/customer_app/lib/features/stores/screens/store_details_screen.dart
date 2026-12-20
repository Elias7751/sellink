import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:url_launcher/url_launcher.dart';
import '../controllers/store_controller.dart';
import '../../../core/widgets/category_image.dart';
import '../../../core/widgets/sellink_ui_effects.dart';
import '../../../routes/app_pages.dart';

class StoreDetailsScreen extends StatefulWidget {
  const StoreDetailsScreen({super.key});

  @override
  State<StoreDetailsScreen> createState() => _StoreDetailsScreenState();
}

class _StoreDetailsScreenState extends State<StoreDetailsScreen> {
  final StoreController storeController = Get.put(StoreController());
  final ScrollController _scrollController = ScrollController();
  late String slug;
  late String storeId;

  @override
  void initState() {
    super.initState();
    // استلام المعاملات الممررة
    final args = Get.arguments as Map<String, dynamic>;
    slug = args['slug'];
    storeId = args['storeId'];

    _scrollController.addListener(_onScroll);

    // جلب بيانات المتجر
    WidgetsBinding.instance.addPostFrameCallback((_) {
      storeController.fetchStoreDetails(slug, storeId);
    });
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    if (_scrollController.position.extentAfter < 300) {
      storeController.loadMoreStoreProducts(storeId);
    }
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _launchURL(String urlString) async {
    if (urlString.isEmpty) return;
    final Uri uri = Uri.parse(urlString);
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (e) {
      Get.snackbar('تنبيه', 'تعذر فتح الرابط');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Obx(() {
        if (storeController.isLoading.value) {
          return const Center(
            child: CircularProgressIndicator(color: Color(0xFF059669)),
          );
        }

        final store = storeController.currentStore;
        final products = storeController.storeProducts;

        if (store.isEmpty) {
          return const Center(child: Text('لم يتم العثور على المتجر'));
        }

        Map<String, dynamic> social = {};
        final rawSocial = store['socialLinks'];
        if (rawSocial is String && rawSocial.trim().isNotEmpty) {
          try {
            final decoded = jsonDecode(rawSocial);
            if (decoded is Map) {
              social = Map<String, dynamic>.from(decoded);
            }
          } catch (_) {}
        } else if (rawSocial is Map) {
          social = Map<String, dynamic>.from(rawSocial);
        }
        final hasSocial = (social['facebook']?.toString().isNotEmpty == true) ||
            (social['instagram']?.toString().isNotEmpty == true) ||
            (social['tiktok']?.toString().isNotEmpty == true) ||
            (social['website']?.toString().isNotEmpty == true);

        return CustomScrollView(
          controller: _scrollController,
          slivers: [
            // صورة المتجر في الأعلى (SliverAppBar)
            SliverAppBar(
              expandedHeight: 200.0,
              floating: false,
              pinned: true,
              flexibleSpace: FlexibleSpaceBar(
                title: Text(
                  store['nameAr'] ?? 'المتجر',
                  style: GoogleFonts.cairo(
                    color: Colors.white,
                    fontWeight: FontWeight.bold,
                    shadows: [const Shadow(color: Colors.black45, blurRadius: 10)],
                  ),
                ),
                background: store['cover'] != null && store['cover'].toString().trim().isNotEmpty
                    ? CategoryImage(
                        imageUrl: store['cover']?.toString(),
                        width: double.infinity,
                        height: double.infinity,
                        borderRadius: 0,
                        fallbackIconSize: 64,
                      )
                    : Container(
                        color: Colors.grey[400],
                        child: const Center(
                          child: Icon(Icons.store, size: 80, color: Colors.white),
                        ),
                      ),
              ),
            ),

            // معلومات المتجر
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.all(16.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            const Icon(
                              Icons.star,
                              color: Colors.amber,
                              size: 24,
                            ),
                            const SizedBox(width: 4),
                            Text(
                              store['rating']?.toString() ?? '5.0',
                              style: const TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ],
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 6,
                          ),
                          decoration: BoxDecoration(
                            color: const Color(0xFF059669).withOpacity(0.1),
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Text(
                            'الحد الأدنى للطلب: ${store['minOrderAmount'] ?? 0} ريال',
                            style: GoogleFonts.cairo(
                              color: const Color(0xFF059669),
                              fontWeight: FontWeight.bold,
                              fontSize: 12,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),

                    // الشعار والاسم والوصف
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (store['logo'] != null && store['logo'].toString().trim().isNotEmpty) ...[
                          CategoryImage(
                            imageUrl: store['logo']?.toString(),
                            width: 60,
                            height: 60,
                            borderRadius: 30,
                            fallbackIconSize: 28,
                          ),
                          const SizedBox(width: 12),
                        ],
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'عن المتجر',
                                style: GoogleFonts.cairo(
                                  fontSize: 16,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                store['description'] ?? 'لا يوجد وصف متاح.',
                                style: GoogleFonts.cairo(
                                  color: Colors.grey[700],
                                  fontSize: 14,
                                  height: 1.5,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),

                    // سياسة التوصيل
                    if (store['deliveryPolicy']?.isNotEmpty == true) ...[
                      const Divider(),
                      const SizedBox(height: 8),
                      Text(
                        'سياسة التوصيل',
                        style: GoogleFonts.cairo(
                          fontSize: 15,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        store['deliveryPolicy'],
                        style: GoogleFonts.cairo(
                          color: Colors.grey[600],
                          fontSize: 13,
                        ),
                      ),
                      const SizedBox(height: 8),
                    ],

                    // سياسة الاسترجاع
                    if (store['returnPolicy']?.isNotEmpty == true) ...[
                      const Divider(),
                      const SizedBox(height: 8),
                      Text(
                        'سياسة الاسترجاع والاستبدال',
                        style: GoogleFonts.cairo(
                          fontSize: 15,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        store['returnPolicy'],
                        style: GoogleFonts.cairo(
                          color: Colors.grey[600],
                          fontSize: 13,
                        ),
                      ),
                      const SizedBox(height: 8),
                    ],

                    // الشروط والأحكام
                    if (store['termsAndConditions']?.isNotEmpty == true) ...[
                      const Divider(),
                      const SizedBox(height: 8),
                      Text(
                        'الشروط والأحكام',
                        style: GoogleFonts.cairo(
                          fontSize: 15,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        store['termsAndConditions'],
                        style: GoogleFonts.cairo(
                          color: Colors.grey[600],
                          fontSize: 13,
                        ),
                      ),
                      const SizedBox(height: 8),
                    ],

                    // روابط التواصل الاجتماعي
                    if (hasSocial) ...[
                      const Divider(),
                      const SizedBox(height: 8),
                      Text(
                        'تواصل معنا',
                        style: GoogleFonts.cairo(
                          fontSize: 15,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          if (social['facebook']?.isNotEmpty == true)
                            IconButton(
                              icon: const Icon(Icons.facebook, color: Colors.blue, size: 30),
                              onPressed: () => _launchURL(social['facebook']),
                            ),
                          if (social['instagram']?.isNotEmpty == true)
                            IconButton(
                              icon: const Icon(Icons.camera_alt, color: Colors.pink, size: 30),
                              onPressed: () => _launchURL(social['instagram']),
                            ),
                          if (social['tiktok']?.isNotEmpty == true)
                            IconButton(
                              icon: const Icon(Icons.music_note, color: Colors.black, size: 30),
                              onPressed: () => _launchURL(social['tiktok']),
                            ),
                          if (social['website']?.isNotEmpty == true)
                            IconButton(
                              icon: const Icon(Icons.language, color: Colors.teal, size: 30),
                              onPressed: () => _launchURL(social['website']),
                            ),
                        ],
                      ),
                    ],

                    const Divider(),
                    const SizedBox(height: 8),
                    Text(
                      'المنتجات',
                      style: GoogleFonts.cairo(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
            ),

            // قائمة المنتجات
            if (products.isEmpty)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.all(32.0),
                  child: Center(
                    child: Text(
                      'لا توجد منتجات في هذا المتجر حالياً',
                      style: GoogleFonts.cairo(color: Colors.grey),
                    ),
                  ),
                ),
              )
            else
              SliverPadding(
                padding: const EdgeInsets.symmetric(horizontal: 16.0),
                sliver: SliverGrid(
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    mainAxisSpacing: 16.0,
                    crossAxisSpacing: 16.0,
                    childAspectRatio: 0.75,
                  ),
                  delegate: SliverChildBuilderDelegate((context, index) {
                    final product = products[index];
                    final List<dynamic>? imgs = product['images'] is List ? product['images'] : null;
                    final String? firstImg = (imgs != null && imgs.isNotEmpty) ? imgs[0]?.toString() : null;

                    return SellinkScrollFadeItem(
                      index: index,
                      child: SellinkTapScale(
                        onTap: () {
                          Get.toNamed(
                            Routes.PRODUCT_DETAILS,
                            arguments: {'productId': product['id']},
                          );
                        },
                        child: Card(
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              // صورة المنتج مع التخزين المؤقت
                              Expanded(
                                child: ClipRRect(
                                  borderRadius: const BorderRadius.vertical(
                                    top: Radius.circular(12),
                                  ),
                                  child: firstImg != null && firstImg.isNotEmpty
                                      ? CategoryImage(
                                          imageUrl: firstImg,
                                          width: double.infinity,
                                          height: double.infinity,
                                          borderRadius: 0,
                                          fallbackIconSize: 32,
                                        )
                                      : Container(
                                          color: Colors.grey[200],
                                          child: const Center(
                                            child: Icon(Icons.image, color: Colors.grey),
                                          ),
                                        ),
                                ),
                              ),
                              Padding(
                                padding: const EdgeInsets.all(8.0),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      product['name'] ?? 'اسم المنتج',
                                      style: GoogleFonts.cairo(
                                        fontWeight: FontWeight.bold,
                                      ),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                    const SizedBox(height: 4),
                                    Row(
                                      mainAxisAlignment:
                                          MainAxisAlignment.spaceBetween,
                                      children: [
                                        Text(
                                          '${product['price']} ريال',
                                          style: const TextStyle(
                                            color: Color(0xFF059669),
                                            fontWeight: FontWeight.bold,
                                          ),
                                        ),
                                        Container(
                                          padding: const EdgeInsets.all(4),
                                          decoration: BoxDecoration(
                                            color: const Color(0xFF059669),
                                            borderRadius: BorderRadius.circular(
                                              8,
                                            ),
                                          ),
                                          child: const Icon(
                                            Icons.add,
                                            color: Colors.white,
                                            size: 16,
                                          ),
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
                    );
                  }, childCount: products.length),
                ),
              ),
            if (storeController.isLoadingMoreProducts.value)
              const SliverToBoxAdapter(
                child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 18),
                  child: Center(
                    child: SizedBox(
                      width: 24,
                      height: 24,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.5,
                        color: Color(0xFF059669),
                      ),
                    ),
                  ),
                ),
              ),
            const SliverToBoxAdapter(child: SizedBox(height: 32)),
          ],
        );
      }),
    );
  }
}
