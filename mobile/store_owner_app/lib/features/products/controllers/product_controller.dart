import 'package:get/get.dart';
import 'package:flutter/material.dart';
import '../../../core/network/api_client.dart';
import '../../../core/widgets/sellink_feedback.dart';

class ProductController extends GetxController {
  static const int _pageSize = 15;
  final ApiClient _apiClient = ApiClient();

  var isLoading = true.obs;
  var isLoadingMore = false.obs;
  var hasMore = true.obs;
  var isSaving = false.obs;
  var myProducts = [].obs;
  var totalCount = 0.obs;

  int _currentPage = 1;
  String _activeSearch = '';
  String _activeStockFilter = 'all';

  @override
  void onInit() {
    super.onInit();
    fetchMyProducts();
  }

  // جلب الدفعة الأولى من منتجات المتجر الحالي
  Future<void> fetchMyProducts({String? search, String? stockFilter}) async {
    try {
      isLoading.value = true;
      _currentPage = 1;
      hasMore.value = true;
      if (search != null) _activeSearch = search.trim();
      if (stockFilter != null) _activeStockFilter = stockFilter;

      final queryParams = <String, dynamic>{
        'page': _currentPage,
        'limit': _pageSize,
      };
      if (_activeSearch.isNotEmpty) {
        queryParams['search'] = _activeSearch;
      }
      if (_activeStockFilter != 'all') {
        queryParams['stockFilter'] = _activeStockFilter;
      }

      final response = await _apiClient.get(
        '/products/store/my',
        queryParameters: queryParams,
      );
      if (response.statusCode == 200) {
        final data = response.data['data'];
        if (data is Map && data['items'] is List) {
          myProducts.value = List<dynamic>.from(data['items']);
          totalCount.value =
              int.tryParse(data['totalItems']?.toString() ?? '') ??
                  myProducts.length;
          final int totalPages =
              int.tryParse(data['totalPages']?.toString() ?? '1') ?? 1;
          hasMore.value = _currentPage < totalPages;
        } else if (data is List) {
          myProducts.value = List<dynamic>.from(data);
          totalCount.value = myProducts.length;
          hasMore.value = false;
        } else {
          myProducts.clear();
          totalCount.value = 0;
          hasMore.value = false;
        }
      }
    } catch (e) {
      if (!ApiClient.isNetworkError(e)) {
        SellinkFeedback.toastError('خطأ', 'حدث خطأ أثناء جلب المنتجات');
      }
    } finally {
      isLoading.value = false;
    }
  }

  /// تحميل المزيد من منتجات المتجر عند التمرير للأسفل
  Future<void> loadMoreProducts() async {
    if (isLoading.value || isLoadingMore.value || !hasMore.value) return;

    try {
      isLoadingMore.value = true;
      final nextPage = _currentPage + 1;
      final queryParams = <String, dynamic>{
        'page': nextPage,
        'limit': _pageSize,
      };
      if (_activeSearch.isNotEmpty) {
        queryParams['search'] = _activeSearch;
      }
      if (_activeStockFilter != 'all') {
        queryParams['stockFilter'] = _activeStockFilter;
      }

      final response = await _apiClient.get(
        '/products/store/my',
        queryParameters: queryParams,
      );
      if (response.statusCode == 200) {
        final data = response.data['data'];
        if (data is Map && data['items'] is List) {
          final items = List<dynamic>.from(data['items']);
          _currentPage = nextPage;
          if (items.isNotEmpty) {
            myProducts.addAll(items);
          }
          final int totalPages =
              int.tryParse(data['totalPages']?.toString() ?? '$nextPage') ??
                  nextPage;
          hasMore.value = _currentPage < totalPages && items.isNotEmpty;
        } else {
          hasMore.value = false;
        }
      }
    } catch (_) {
    } finally {
      isLoadingMore.value = false;
    }
  }

  // إضافة منتج جديد
  Future<void> addProduct(Map<String, dynamic> productData, {Function? onSuccessClear}) async {
    try {
      isSaving.value = true;

      final response = await _apiClient.post('/products', data: productData);
      if (response.statusCode == 201 || response.statusCode == 200) {
        fetchMyProducts(); // تحديث القائمة
        
        // إظهار حوار يسأل المستخدم
        Get.defaultDialog(
          title: 'تم بنجاح',
          middleText: 'تم إضافة المنتج بنجاح. هل تريد إضافة منتج آخر؟',
          textConfirm: 'إضافة منتج آخر',
          textCancel: 'العودة للقائمة',
          confirmTextColor: Color(0xFFFFFFFF),
          cancelTextColor: Color(0xFF059669),
          buttonColor: Color(0xFF059669),
          onConfirm: () {
            Get.back(); // إغلاق الحوار
            // سنقوم بتفريغ الحقول من الشاشة نفسها
            if (onSuccessClear != null) {
              onSuccessClear();
            }
          },
          onCancel: () {
            Get.back(); // إغلاق الحوار
            Get.back(); // إغلاق شاشة إضافة المنتج والعودة للقائمة
          },
        );
      }
    } catch (e) {
      SellinkFeedback.toastError('خطأ', 'حدث خطأ أثناء إضافة المنتج');
    } finally {
      isSaving.value = false;
    }
  }

  // تحديث منتج موجود
  Future<void> updateProduct(
    String productId,
    Map<String, dynamic> productData,
  ) async {
    try {
      isSaving.value = true;

      final response = await _apiClient.put(
        '/products/$productId',
        data: productData,
      );
      if (response.statusCode == 200) {
        fetchMyProducts(); // تحديث القائمة
        Get.back(); // العودة للشاشة السابقة
        await SellinkFeedback.successPopup(
          title: 'تم تحديث المنتج',
          message: 'تم حفظ تعديلات المنتج بنجاح.',
          autoCloseAfter: const Duration(seconds: 3),
        );
      }
    } catch (e) {
      SellinkFeedback.toastError('خطأ', 'حدث خطأ أثناء تحديث المنتج');
    } finally {
      isSaving.value = false;
    }
  }

  // حذف منتج
  Future<void> deleteProduct(String productId) async {
    try {
      isLoading.value = true;

      final response = await _apiClient.delete('/products/$productId');
      if (response.statusCode == 200) {
        SellinkFeedback.toastSuccess('تم الحذف', 'تم حذف المنتج بنجاح');
        fetchMyProducts(); // تحديث القائمة
      }
    } catch (e) {
      SellinkFeedback.toastError('خطأ', 'حدث خطأ أثناء حذف المنتج');
    } finally {
      isLoading.value = false;
    }
  }

  // تعديل سريع للسعر والمخزون والحالة
  Future<void> quickUpdateProduct(
    String productId, {
    required int stock,
    required double price,
    required String status,
  }) async {
    try {
      final response = await _apiClient.put(
        '/products/$productId',
        data: {
          'stock': stock < 0 ? 0 : stock,
          'price': price < 0 ? 0 : price,
          'status': status,
        },
      );
      if (response.statusCode == 200) {
        SellinkFeedback.toastSuccess('تم التحديث', 'تم حفظ التعديلات السريعة للمنتج');
        await fetchMyProducts();
      }
    } catch (e) {
      SellinkFeedback.toastError('خطأ', 'تعذر تحديث بيانات المنتج');
    }
  }

  // تعديل المخزون السريع
  Future<void> quickUpdateStock(String productId, int newStock) async {
    try {
      final response = await _apiClient.put(
        '/products/$productId',
        data: {'stock': newStock < 0 ? 0 : newStock},
      );
      if (response.statusCode == 200) {
        SellinkFeedback.toastSuccess('تم التحديث', 'تم تحديث كمية المخزون بنجاح');
        await fetchMyProducts();
      }
    } catch (e) {
      SellinkFeedback.toastError('خطأ', 'تعذر تحديث المخزون');
    }
  }

  // نسخ منتج موجود بسرعة
  Future<void> duplicateProduct(Map<String, dynamic> product) async {
    try {
      isSaving.value = true;
      final payload = {
        'name': '${product['name']} (نسخة)',
        'description': product['description'] ?? '',
        'price': double.tryParse(product['price']?.toString() ?? '0') ?? 0,
        if (product['discountPrice'] != null)
          'discountPrice': double.tryParse(product['discountPrice'].toString()),
        'stock': int.tryParse(product['stock']?.toString() ?? '0') ?? 0,
        'unit': product['unit'] ?? 'قطعة',
        'images': product['images'] ?? [],
        if (product['categoryId'] != null) 'categoryId': product['categoryId'],
      };
      final response = await _apiClient.post('/products', data: payload);
      if (response.statusCode == 201 || response.statusCode == 200) {
        await SellinkFeedback.successPopup(
          title: 'تم نسخ المنتج',
          message: 'تمت إضافة نسخة جديدة من "${product['name']}" إلى منتجاتك.',
          autoCloseAfter: const Duration(seconds: 3),
        );
        await fetchMyProducts();
      }
    } catch (e) {
      SellinkFeedback.toastWarning('تنبيه', 'تعذر نسخ المنتج (تحقق من صلاحيات وحد المتجر)');
    } finally {
      isSaving.value = false;
    }
  }
}
