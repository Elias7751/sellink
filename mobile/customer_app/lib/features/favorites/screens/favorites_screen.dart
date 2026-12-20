import 'package:flutter/material.dart';
import 'package:get/get.dart';
import '../controllers/favorite_controller.dart';
import '../../../core/widgets/category_image.dart';
import '../../../routes/app_pages.dart';

class FavoritesScreen extends StatelessWidget {
  const FavoritesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final FavoriteController favoriteController = Get.put(FavoriteController());

    return Scaffold(
      appBar: AppBar(
        title: const Text('المفضلات'),
        centerTitle: true,
      ),
      body: Obx(() {
        if (favoriteController.isLoading.value) {
          return const Center(child: CircularProgressIndicator(color: Color(0xFF059669)));
        }

        if (favoriteController.myFavorites.isEmpty) {
          return RefreshIndicator(
            onRefresh: () => favoriteController.fetchFavorites(),
            color: const Color(0xFF059669),
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              child: SizedBox(
                height: MediaQuery.of(context).size.height - 200,
                child: Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.favorite_border, size: 100, color: Colors.grey),
                      const SizedBox(height: 16),
                      const Text(
                        'لا توجد منتجات في المفضلة',
                        style: TextStyle(fontSize: 20, color: Colors.grey),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
        }

        return RefreshIndicator(
          onRefresh: () => favoriteController.fetchFavorites(),
          color: const Color(0xFF059669),
          child: ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: favoriteController.myFavorites.length,
            itemBuilder: (context, index) {
              final product = favoriteController.myFavorites[index];
              return Card(
                margin: const EdgeInsets.only(bottom: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                child: InkWell(
                  onTap: () {
                    Get.toNamed(Routes.PRODUCT_DETAILS, arguments: {'product': product});
                  },
                  child: Padding(
                    padding: const EdgeInsets.all(12.0),
                    child: Row(
                      children: [
                        Container(
                          width: 80,
                          height: 80,
                          decoration: BoxDecoration(
                            color: Colors.grey[200],
                            borderRadius: BorderRadius.circular(8),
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
                              ? const Icon(Icons.image, color: Colors.grey)
                              : null,
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                product['name'] ?? 'منتج',
                                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '${product['price']} ريال',
                                style: const TextStyle(
                                  color: Color(0xFF059669),
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.favorite, color: Colors.red),
                          onPressed: () {
                            favoriteController.toggleFavorite(product['id']);
                          },
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        );
      }),
    );
  }
}
