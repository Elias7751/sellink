import 'dart:convert';
import 'package:get/get.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../core/network/api_client.dart';
import '../../../core/widgets/sellink_feedback.dart';

class HomeController extends GetxController {
  static const String _homeCacheKey = 'sellink_customer_home_cache_v1';
  final ApiClient _apiClient = ApiClient();

  var isLoading = true.obs;
  var isRefreshing = false.obs;
  var ads = [].obs;
  var categories = [].obs;
  var featuredStores = [].obs;
  var featuredProducts = [].obs;
  var offers = [].obs;
  var searchProducts = [].obs;
  var searchStores = [].obs;
  var isSearching = false.obs;

  @override
  void onInit() {
    super.onInit();
    _initHome();
  }

  Future<void> _initHome() async {
    await _loadCachedHomeData();
    await fetchHomeData(silent: categories.isNotEmpty || featuredStores.isNotEmpty);
  }

  List<dynamic> _extractItems(dynamic rawData) {
    if (rawData is List) return rawData;
    if (rawData is Map && rawData['items'] is List) {
      return List<dynamic>.from(rawData['items']);
    }
    return [];
  }

  Future<void> _loadCachedHomeData() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_homeCacheKey);
      if (raw == null || raw.isEmpty) return;
      final decoded = jsonDecode(raw);
      if (decoded is! Map) return;
      ads.value = decoded['ads'] is List ? decoded['ads'] : [];
      categories.value = decoded['categories'] is List ? decoded['categories'] : [];
      offers.value = decoded['offers'] is List ? decoded['offers'] : [];
      featuredStores.value = decoded['featuredStores'] is List ? decoded['featuredStores'] : [];
      featuredProducts.value = decoded['featuredProducts'] is List ? decoded['featuredProducts'] : [];
      if (categories.isNotEmpty || featuredStores.isNotEmpty || featuredProducts.isNotEmpty) {
        isLoading.value = false;
      }
    } catch (_) {
      // تجاهل الكاش التالف
    }
  }

  Future<void> _saveCachedHomeData() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final payload = jsonEncode({
        'ads': ads,
        'categories': categories,
        'offers': offers,
        'featuredStores': featuredStores,
        'featuredProducts': featuredProducts,
      });
      await prefs.setString(_homeCacheKey, payload);
    } catch (_) {}
  }

  Future<dynamic> _safeGet(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    try {
      return await _apiClient.get(path, queryParameters: queryParameters);
    } catch (_) {
      return null;
    }
  }

  Future<void> fetchHomeData({bool silent = false}) async {
    try {
      if (!silent) {
        isLoading.value = true;
      } else {
        isRefreshing.value = true;
      }

      // جلب جميع بيانات الرئيسية بالتوازي وبأحجام خفيفة لسرعة الظهور
      final results = await Future.wait<dynamic>([
        _safeGet('/ads/placements/home_banner'),
        _safeGet('/categories'),
        _safeGet('/offers'),
        _safeGet('/stores', queryParameters: {'isFeatured': 'true', 'page': 1, 'limit': 8}),
        _safeGet('/products', queryParameters: {'sort': 'rating', 'page': 1, 'limit': 6}),
      ]);

      final adsRes = results[0];
      if (adsRes != null && adsRes.statusCode == 200) {
        ads.value = _extractItems(adsRes.data['data']);
      }

      final catsRes = results[1];
      if (catsRes != null && catsRes.statusCode == 200) {
        categories.value = _extractItems(catsRes.data['data']);
      }

      final offersRes = results[2];
      if (offersRes != null && offersRes.statusCode == 200) {
        offers.value = _extractItems(offersRes.data['data']);
      }

      final storesRes = results[3];
      if (storesRes != null && storesRes.statusCode == 200) {
        final list = _extractItems(storesRes.data['data']);
        featuredStores.value = list.where((s) => s['isFeatured'] == true).toList();
      }

      final prodsRes = results[4];
      if (prodsRes != null && prodsRes.statusCode == 200) {
        featuredProducts.value = _extractItems(prodsRes.data['data']).take(6).toList();
      }

      final anySuccess = results.any((r) => r != null && r.statusCode == 200);
      if (anySuccess) {
        await _saveCachedHomeData();
      }
    } catch (e) {
      if (!silent && !ApiClient.isNetworkError(e) && categories.isEmpty && featuredStores.isEmpty) {
        SellinkFeedback.toastError('خطأ', 'تعذر تحديث بيانات الصفحة الرئيسية');
      }
    } finally {
      isLoading.value = false;
      isRefreshing.value = false;
    }
  }

  Future<void> searchCatalog({
    required String query,
    String sort = 'rating',
    String? categoryId,
    String? minPrice,
    String? maxPrice,
  }) async {
    try {
      isSearching.value = true;
      final prodParams = <String, dynamic>{'sort': sort, 'page': 1, 'limit': 20};
      if (query.trim().isNotEmpty) prodParams['search'] = query.trim();
      if (categoryId != null && categoryId.isNotEmpty) prodParams['categoryId'] = categoryId;
      if (minPrice != null && minPrice.trim().isNotEmpty) prodParams['minPrice'] = minPrice.trim();
      if (maxPrice != null && maxPrice.trim().isNotEmpty) prodParams['maxPrice'] = maxPrice.trim();

      final storeParams = <String, dynamic>{'page': 1, 'limit': 15};
      if (query.trim().isNotEmpty) storeParams['search'] = query.trim();
      if (categoryId != null && categoryId.isNotEmpty) storeParams['categoryId'] = categoryId;

      final responses = await Future.wait([
        _apiClient.get('/products', queryParameters: prodParams),
        _apiClient.get('/stores', queryParameters: storeParams),
      ]);

      searchProducts.value = _extractItems(responses[0].data['data']);
      searchStores.value = _extractItems(responses[1].data['data']);
    } catch (_) {
      // الاحتفاظ بآخر نتائج
    } finally {
      isSearching.value = false;
    }
  }
}
