import 'dart:convert';
import 'package:get/get.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../core/network/api_client.dart';
import '../../../core/widgets/sellink_feedback.dart';
import '../../auth/controllers/auth_controller.dart';

class DashboardController extends GetxController {
  static const String _cacheKey = 'sellink_merchant_dashboard_cache_v1';
  final ApiClient _apiClient = ApiClient();

  var isLoading = true.obs;
  var isTogglingAvailability = false.obs;
  var summary = {}.obs;
  var ledger = {}.obs;
  var lowStockCount = 0.obs;
  var pendingOrdersCount = 0.obs;
  var recentOrders = [].obs;

  @override
  void onInit() {
    super.onInit();
    _initDashboard();
  }

  Future<void> _initDashboard() async {
    await _loadCache();
    await fetchDashboardData(silent: summary.isNotEmpty || recentOrders.isNotEmpty);
  }

  Future<void> _loadCache() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_cacheKey);
      if (raw == null || raw.isEmpty) return;
      final decoded = jsonDecode(raw);
      if (decoded is! Map) return;
      if (decoded['summary'] is Map) summary.value = decoded['summary'];
      if (decoded['ledger'] is Map) ledger.value = decoded['ledger'];
      lowStockCount.value = int.tryParse(decoded['lowStockCount']?.toString() ?? '0') ?? 0;
      pendingOrdersCount.value = int.tryParse(decoded['pendingOrdersCount']?.toString() ?? '0') ?? 0;
      if (decoded['recentOrders'] is List) recentOrders.value = decoded['recentOrders'];
      isLoading.value = false;
    } catch (_) {}
  }

  Future<void> _saveCache() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(
        _cacheKey,
        jsonEncode({
          'summary': summary,
          'ledger': ledger,
          'lowStockCount': lowStockCount.value,
          'pendingOrdersCount': pendingOrdersCount.value,
          'recentOrders': recentOrders,
        }),
      );
    } catch (_) {}
  }

  Future<dynamic> _safeGet(String path) async {
    try {
      return await _apiClient.get(path);
    } catch (_) {
      return null;
    }
  }

  Future<void> fetchDashboardData({bool silent = false}) async {
    try {
      if (!silent) {
        isLoading.value = true;
      }

      // تحميل متوازٍ لجميع بيانات لوحة التحكم لتسريع الاستجابة الفورية
      final results = await Future.wait<dynamic>([
        _safeGet('/analytics/store/summary'),
        _safeGet('/stores/my-store/ledger'),
        _safeGet('/products/store/my'),
        _safeGet('/orders/store'),
      ]);

      final summaryResponse = results[0];
      if (summaryResponse != null && summaryResponse.statusCode == 200) {
        summary.value = summaryResponse.data['data'] ?? {};
      }

      final ledgerResponse = results[1];
      if (ledgerResponse != null && ledgerResponse.statusCode == 200) {
        ledger.value = ledgerResponse.data['data'] ?? {};
      }

      final productsResponse = results[2];
      if (productsResponse != null && productsResponse.statusCode == 200) {
        final raw = productsResponse.data['data'];
        final List items = raw is Map && raw['items'] is List
            ? raw['items']
            : (raw is List ? raw : []);
        lowStockCount.value = items.where((p) {
          final stock = int.tryParse(p['stock']?.toString() ?? '0') ?? 0;
          return stock <= 5;
        }).length;
      }

      final ordersResponse = results[3];
      if (ordersResponse != null && ordersResponse.statusCode == 200) {
        final raw = ordersResponse.data['data'];
        final List allOrders = raw is Map && raw['items'] is List
            ? raw['items']
            : (raw is List ? raw : []);
        pendingOrdersCount.value =
            allOrders.where((o) => o['status'] == 'pending').length;
        recentOrders.value = allOrders.take(5).toList();
      }

      await _saveCache();
    } catch (e) {
      if (!silent && !ApiClient.isNetworkError(e)) {
        SellinkFeedback.toastError('خطأ', 'حدث خطأ أثناء جلب بيانات لوحة التحكم');
      }
    } finally {
      isLoading.value = false;
    }
  }

  Future<void> toggleTempClose(bool closed) async {
    try {
      isTogglingAvailability.value = true;
      final res = await _apiClient.put(
        '/stores/my-store/availability',
        data: {'isTemporarilyClosed': closed},
      );
      if (res.statusCode == 200) {
        final auth = Get.find<AuthController>();
        final updated = Map<String, dynamic>.from(auth.currentStore);
        updated['isTemporarilyClosed'] = closed;
        auth.currentStore.value = updated;
        await SellinkFeedback.successPopup(
          title: closed ? 'تم الإغلاق المؤقت' : 'المتجر مفتوح الآن',
          message: closed
              ? 'تم تفعيل وضع الإغلاق المؤقت ولن يستقبل المتجر طلبات جديدة حتى تعيد فتحه.'
              : 'متجرك جاهز الآن لاستقبال طلبات العملاء.',
          autoCloseAfter: const Duration(seconds: 3),
        );
      }
    } catch (_) {
      SellinkFeedback.toastError('خطأ', 'تعذر تحديث حالة المتجر');
    } finally {
      isTogglingAvailability.value = false;
    }
  }
}
