import 'package:get/get.dart';
import '../../../core/network/api_client.dart';
import '../../../core/widgets/sellink_feedback.dart';

class StoreController extends GetxController {
  static const int _pageSize = 10;
  static const int _productsPageSize = 12;
  final ApiClient _apiClient = ApiClient();

  var isLoading = true.obs;
  var isLoadingMore = false.obs;
  var hasMore = true.obs;
  var isLoadingMoreProducts = false.obs;
  var hasMoreProducts = true.obs;
  var stores = [].obs;
  var currentStore = {}.obs;
  var storeProducts = [].obs;

  int _currentPage = 1;
  int _productsPage = 1;
  String? _activeCategoryId;
  String? _activeSearch;

  @override
  void onInit() {
    super.onInit();
    fetchStores();
  }

  /// جلب الصفحة الأولى من المتاجر بسرعة (10 متاجر في الدفعة الأولى)
  Future<void> fetchStores({String? categoryId, String? search}) async {
    try {
      isLoading.value = true;
      _currentPage = 1;
      _activeCategoryId = categoryId;
      _activeSearch = search?.trim();
      hasMore.value = true;

      final queryParams = <String, dynamic>{
        'page': _currentPage,
        'limit': _pageSize,
      };
      if (categoryId != null && categoryId.isNotEmpty) {
        queryParams['categoryId'] = categoryId;
      }
      if (_activeSearch != null && _activeSearch!.isNotEmpty) {
        queryParams['search'] = _activeSearch;
      }

      final response = await _apiClient.get(
        '/stores',
        queryParameters: queryParams,
      );

      if (response.statusCode == 200) {
        final data = response.data['data'];
        if (data is Map && data['items'] is List) {
          final items = List<dynamic>.from(data['items']);
          stores.value = items;
          final int totalPages = int.tryParse(data['totalPages']?.toString() ?? '1') ?? 1;
          hasMore.value = _currentPage < totalPages;
        } else if (data is List) {
          stores.value = data;
          hasMore.value = false;
        } else {
          stores.clear();
          hasMore.value = false;
        }
      }
    } catch (e) {
      if (!ApiClient.isNetworkError(e)) {
        SellinkFeedback.toastError('خطأ', 'حدث خطأ أثناء جلب المتاجر');
      }
    } finally {
      isLoading.value = false;
    }
  }

  /// تحميل الدفعة التالية عند التمرير للأسفل
  Future<void> loadMoreStores() async {
    if (isLoading.value || isLoadingMore.value || !hasMore.value) return;

    try {
      isLoadingMore.value = true;
      final nextPage = _currentPage + 1;

      final queryParams = <String, dynamic>{
        'page': nextPage,
        'limit': _pageSize,
      };
      if (_activeCategoryId != null && _activeCategoryId!.isNotEmpty) {
        queryParams['categoryId'] = _activeCategoryId;
      }
      if (_activeSearch != null && _activeSearch!.isNotEmpty) {
        queryParams['search'] = _activeSearch;
      }

      final response = await _apiClient.get(
        '/stores',
        queryParameters: queryParams,
      );

      if (response.statusCode == 200) {
        final data = response.data['data'];
        if (data is Map && data['items'] is List) {
          final items = List<dynamic>.from(data['items']);
          _currentPage = nextPage;
          if (items.isNotEmpty) {
            stores.addAll(items);
          }
          final int totalPages = int.tryParse(data['totalPages']?.toString() ?? '$nextPage') ?? nextPage;
          hasMore.value = _currentPage < totalPages && items.isNotEmpty;
        } else {
          hasMore.value = false;
        }
      }
    } catch (_) {
      // تجاهل أخطاء التحميل الإضافي بصمت مع الإبقاء على المعروض
    } finally {
      isLoadingMore.value = false;
    }
  }

  // جلب تفاصيل متجر معين مع منتجاته (مع ترقيم تدريجي للمنتجات)
  Future<void> fetchStoreDetails(String slug, String storeId) async {
    try {
      isLoading.value = true;
      _productsPage = 1;
      hasMoreProducts.value = true;

      final responses = await Future.wait([
        _apiClient.get('/stores/$slug'),
        _apiClient.get(
          '/products',
          queryParameters: {
            'storeId': storeId,
            'page': _productsPage,
            'limit': _productsPageSize,
          },
        ),
      ]);

      final storeResponse = responses[0];
      if (storeResponse.statusCode == 200) {
        currentStore.value = storeResponse.data['data'] ?? {};
      }

      final productsResponse = responses[1];
      if (productsResponse.statusCode == 200) {
        final pData = productsResponse.data['data'];
        if (pData is Map && pData['items'] is List) {
          storeProducts.value = List<dynamic>.from(pData['items']);
          final int totalPages =
              int.tryParse(pData['totalPages']?.toString() ?? '1') ?? 1;
          hasMoreProducts.value = _productsPage < totalPages;
        } else if (pData is List) {
          storeProducts.value = List<dynamic>.from(pData);
          hasMoreProducts.value = false;
        } else {
          storeProducts.clear();
          hasMoreProducts.value = false;
        }
      }
    } catch (e) {
      if (!ApiClient.isNetworkError(e)) {
        SellinkFeedback.toastError('خطأ', 'حدث خطأ أثناء جلب تفاصيل المتجر');
      }
    } finally {
      isLoading.value = false;
    }
  }

  /// تحميل دفعة إضافية من منتجات المتجر عند التمرير للأسفل
  Future<void> loadMoreStoreProducts(String storeId) async {
    if (isLoading.value || isLoadingMoreProducts.value || !hasMoreProducts.value) {
      return;
    }

    try {
      isLoadingMoreProducts.value = true;
      final nextPage = _productsPage + 1;
      final response = await _apiClient.get(
        '/products',
        queryParameters: {
          'storeId': storeId,
          'page': nextPage,
          'limit': _productsPageSize,
        },
      );

      if (response.statusCode == 200) {
        final pData = response.data['data'];
        if (pData is Map && pData['items'] is List) {
          final items = List<dynamic>.from(pData['items']);
          _productsPage = nextPage;
          if (items.isNotEmpty) {
            storeProducts.addAll(items);
          }
          final int totalPages =
              int.tryParse(pData['totalPages']?.toString() ?? '$nextPage') ??
                  nextPage;
          hasMoreProducts.value = _productsPage < totalPages && items.isNotEmpty;
        } else {
          hasMoreProducts.value = false;
        }
      }
    } catch (_) {
      // تجاهل أخطاء الترقيم الإضافي بصمت
    } finally {
      isLoadingMoreProducts.value = false;
    }
  }
}
