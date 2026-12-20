import 'package:get/get.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../core/network/api_client.dart';
import '../../../core/widgets/sellink_feedback.dart';
import '../../cart/controllers/cart_controller.dart';
import '../../../routes/app_pages.dart';

class OrderController extends GetxController {
  static const int _pageSize = 12;
  final ApiClient _apiClient = ApiClient();

  var isLoading = false.obs;
  var isLoadingMore = false.obs;
  var isUpdatingPayment = false.obs;
  var hasMore = true.obs;
  var myOrders = [].obs;
  var currentOrder = <String, dynamic>{}.obs;
  int _currentPage = 1;

  @override
  void onInit() {
    super.onInit();
    fetchMyOrders();
  }

  Future<void> fetchMyOrders() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('token');
    if (token == null || token.isEmpty) {
      myOrders.clear();
      hasMore.value = false;
      isLoading.value = false;
      return;
    }

    try {
      isLoading.value = true;
      _currentPage = 1;
      hasMore.value = true;

      final response = await _apiClient.get(
        '/orders/my',
        queryParameters: {'page': _currentPage, 'limit': _pageSize},
      );
      if (response.statusCode == 200) {
        final data = response.data['data'];
        if (data is Map && data['items'] is List) {
          myOrders.value = List<dynamic>.from(data['items']);
          final int totalPages =
              int.tryParse(data['totalPages']?.toString() ?? '1') ?? 1;
          hasMore.value = _currentPage < totalPages;
        } else if (data is List) {
          myOrders.value = List<dynamic>.from(data);
          hasMore.value = false;
        } else {
          myOrders.clear();
          hasMore.value = false;
        }
      }
    } catch (e) {
      if (!ApiClient.isNetworkError(e)) {
        Get.snackbar('خطأ', 'حدث خطأ أثناء جلب الطلبات');
      }
    } finally {
      isLoading.value = false;
    }
  }

  Future<void> loadMoreOrders() async {
    if (isLoading.value || isLoadingMore.value || !hasMore.value) return;

    try {
      isLoadingMore.value = true;
      final nextPage = _currentPage + 1;
      final response = await _apiClient.get(
        '/orders/my',
        queryParameters: {'page': nextPage, 'limit': _pageSize},
      );
      if (response.statusCode == 200) {
        final data = response.data['data'];
        if (data is Map && data['items'] is List) {
          final items = List<dynamic>.from(data['items']);
          _currentPage = nextPage;
          if (items.isNotEmpty) {
            myOrders.addAll(items);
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

  Future<void> fetchOrderDetails(String orderId) async {
    try {
      isLoading.value = true;

      final response = await _apiClient.get('/orders/$orderId');
      if (response.statusCode == 200) {
        currentOrder.value = Map<String, dynamic>.from(response.data['data'] ?? {});
      }
    } catch (e) {
      if (!ApiClient.isNetworkError(e)) {
        Get.snackbar('خطأ', 'حدث خطأ أثناء جلب تفاصيل الطلب');
      }
    } finally {
      isLoading.value = false;
    }
  }

  Future<void> reorder(Map<dynamic, dynamic> order) async {
    try {
      var fullOrder = order;
      if (order['items'] is! List || (order['items'] as List).isEmpty) {
        final orderId = order['id']?.toString() ?? '';
        if (orderId.isNotEmpty) {
          final response = await _apiClient.get('/orders/$orderId');
          if (response.statusCode == 200 && response.data['data'] is Map) {
            fullOrder = response.data['data'];
          }
        }
      }

      final cartController = Get.put(CartController(), permanent: true);
      cartController.reorderFromOrder(fullOrder);
      if (cartController.cartItems.isNotEmpty) {
        Get.toNamed(Routes.CART);
      }
    } catch (_) {
      Get.snackbar('خطأ', 'تعذر تجهيز إعادة الطلب حالياً');
    }
  }

  /// إرفاق أو إعادة إرفاق إيصال الدفع لطلب قائم
  Future<bool> submitPaymentReceipt(
    String orderId, {
    String? receiptUrl,
    String? reference,
  }) async {
    try {
      isUpdatingPayment.value = true;
      final res = await _apiClient.put(
        '/orders/$orderId/payment-receipt',
        data: {
          if (receiptUrl != null && receiptUrl.isNotEmpty)
            'paymentReceiptUrl': receiptUrl,
          if (reference != null && reference.isNotEmpty)
            'paymentReference': reference,
        },
      );
      if (res.statusCode == 200) {
        if (res.data is Map && res.data['data'] is Map) {
          final updated = Map<String, dynamic>.from(res.data['data']);
          currentOrder['paymentStatus'] = updated['paymentStatus'];
          currentOrder['paymentReceiptUrl'] = updated['paymentReceiptUrl'];
          currentOrder['paymentReference'] = updated['paymentReference'];
          currentOrder['paymentNote'] = updated['paymentNote'];
          currentOrder.refresh();
        }
        fetchMyOrders();
        await SellinkFeedback.successPopup(
          title: 'تم إرسال الإيصال',
          message: 'تم إرفاق إيصال التحويل بنجاح وهو الآن بانتظار المراجعة.',
          autoCloseAfter: const Duration(seconds: 3),
        );
        return true;
      }
      return false;
    } catch (_) {
      SellinkFeedback.toastError('خطأ', 'تعذر إرسال إيصال الدفع حالياً');
      return false;
    } finally {
      isUpdatingPayment.value = false;
    }
  }

  // دالة مساعدة لترجمة حالة الطلب
  String translateStatus(String status) {
    switch (status) {
      case 'pending':
      case 'new':
        return 'قيد المراجعة';
      case 'accepted':
        return 'تم القبول';
      case 'preparing':
        return 'جاري التجهيز';
      case 'on_the_way':
        return 'في الطريق';
      case 'delivered':
        return 'تم التوصيل';
      case 'cancelled':
        return 'ملغي';
      default:
        return status;
    }
  }
}
