import 'package:get/get.dart';
import '../../../core/network/api_client.dart';
import '../../../core/widgets/sellink_feedback.dart';

class OrderController extends GetxController {
  static const int _pageSize = 15;
  final ApiClient _apiClient = ApiClient();

  var isLoading = true.obs;
  var isLoadingMore = false.obs;
  var hasMore = true.obs;
  var isUpdating = false.obs;
  var storeOrders = [].obs;
  var currentOrder = {}.obs;

  int _currentPage = 1;
  String _activeStatus = 'all';
  String _activeSearch = '';

  @override
  void onInit() {
    super.onInit();
    fetchStoreOrders();
  }

  // جلب طلبات المتجر بشكل مجزّأ (Pagination)
  Future<void> fetchStoreOrders({String? status, String? search}) async {
    try {
      isLoading.value = true;
      _currentPage = 1;
      hasMore.value = true;
      if (status != null) _activeStatus = status;
      if (search != null) _activeSearch = search.trim();

      final queryParams = <String, dynamic>{
        'page': _currentPage,
        'limit': _pageSize,
      };
      if (_activeStatus != 'all') {
        queryParams['status'] = _activeStatus;
      }
      if (_activeSearch.isNotEmpty) {
        queryParams['search'] = _activeSearch;
      }

      final response = await _apiClient.get(
        '/orders/store',
        queryParameters: queryParams,
      );
      if (response.statusCode == 200) {
        final data = response.data['data'];
        if (data is Map && data['items'] is List) {
          storeOrders.value = List<dynamic>.from(data['items']);
          final int totalPages =
              int.tryParse(data['totalPages']?.toString() ?? '1') ?? 1;
          hasMore.value = _currentPage < totalPages;
        } else if (data is List) {
          storeOrders.value = List<dynamic>.from(data);
          hasMore.value = false;
        } else {
          storeOrders.clear();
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

  /// تحميل المزيد من طلبات المتجر عند التمرير للأسفل
  Future<void> loadMoreOrders() async {
    if (isLoading.value || isLoadingMore.value || !hasMore.value) return;

    try {
      isLoadingMore.value = true;
      final nextPage = _currentPage + 1;
      final queryParams = <String, dynamic>{
        'page': nextPage,
        'limit': _pageSize,
      };
      if (_activeStatus != 'all') {
        queryParams['status'] = _activeStatus;
      }
      if (_activeSearch.isNotEmpty) {
        queryParams['search'] = _activeSearch;
      }

      final response = await _apiClient.get(
        '/orders/store',
        queryParameters: queryParams,
      );
      if (response.statusCode == 200) {
        final data = response.data['data'];
        if (data is Map && data['items'] is List) {
          final items = List<dynamic>.from(data['items']);
          _currentPage = nextPage;
          if (items.isNotEmpty) {
            storeOrders.addAll(items);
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

  // جلب تفاصيل طلب معين
  Future<void> fetchOrderDetails(String orderId) async {
    try {
      isLoading.value = true;

      final response = await _apiClient.get('/orders/$orderId');
      if (response.statusCode == 200) {
        currentOrder.value = response.data['data'];
      }
    } catch (e) {
      if (!ApiClient.isNetworkError(e)) {
        Get.snackbar('خطأ', 'حدث خطأ أثناء جلب تفاصيل الطلب');
      }
    } finally {
      isLoading.value = false;
    }
  }

  // تحديث حالة الطلب
  Future<void> updateOrderStatus(
    String orderId,
    String newStatus, {
    String? deliveryPin,
  }) async {
    try {
      isUpdating.value = true;

      final payload = <String, dynamic>{'status': newStatus};
      if (deliveryPin != null && deliveryPin.isNotEmpty) {
        payload['deliveryPin'] = deliveryPin;
      }

      final response = await _apiClient.put(
        '/orders/$orderId/status',
        data: payload,
      );

      if (response.statusCode == 200) {
        // تحديث البيانات محلياً
        currentOrder['status'] = newStatus;
        currentOrder.refresh();
        fetchStoreOrders(); // تحديث القائمة الرئيسية
        await SellinkFeedback.successPopup(
          title: 'تم تحديث حالة الطلب',
          message: 'أصبحت حالة الطلب الآن: ${translateStatus(newStatus)}',
          autoCloseAfter: const Duration(seconds: 3),
        );
      }
    } catch (e) {
      SellinkFeedback.toastError('خطأ', 'تعذر تحديث حالة الطلب (تحقق من الصلاحية أو رمز التسليم)');
    } finally {
      isUpdating.value = false;
    }
  }

  // إسناد طلب لمندوب توصيل
  Future<bool> assignDriver(
    String orderId,
    String driverId, {
    int? estimatedMinutes,
  }) async {
    try {
      isUpdating.value = true;
      final res = await _apiClient.put(
        '/orders/$orderId/assign-driver',
        data: {
          'driverId': driverId,
          if (estimatedMinutes != null) 'estimatedMinutes': estimatedMinutes,
        },
      );
      if (res.statusCode == 200) {
        await fetchOrderDetails(orderId);
        await fetchStoreOrders();
        await SellinkFeedback.successPopup(
          title: 'تم إسناد المندوب',
          message: 'تم إسناد الطلب لمندوب التوصيل بنجاح.',
          autoCloseAfter: const Duration(seconds: 3),
        );
        return true;
      }
      return false;
    } catch (_) {
      SellinkFeedback.toastError('خطأ', 'تعذر إسناد الطلب للمندوب');
      return false;
    } finally {
      isUpdating.value = false;
    }
  }

  // مراجعة وتأكيد أو رفض إيصال الدفع للطلب
  Future<bool> verifyPayment(
    String orderId,
    String paymentStatus, {
    String? paymentNote,
  }) async {
    try {
      isUpdating.value = true;
      final res = await _apiClient.put(
        '/orders/$orderId/verify-payment',
        data: {
          'paymentStatus': paymentStatus,
          if (paymentNote != null && paymentNote.trim().isNotEmpty)
            'paymentNote': paymentNote.trim(),
        },
      );
      if (res.statusCode == 200) {
        currentOrder['paymentStatus'] = paymentStatus;
        currentOrder['paymentNote'] = paymentNote?.trim();
        currentOrder.refresh();
        fetchStoreOrders();
        await SellinkFeedback.successPopup(
          title: paymentStatus == 'verified' ? 'تم تأكيد الدفع' : 'تم تحديث حالة الإيصال',
          message: paymentStatus == 'verified'
              ? 'تم توثيق استلام الحوالة بنجاح وإشعار العميل.'
              : 'تم إشعار العميل بملاحظة رفض الإيصال.',
          autoCloseAfter: const Duration(seconds: 3),
        );
        return true;
      }
      return false;
    } catch (_) {
      SellinkFeedback.toastError('خطأ', 'تعذر تحديث حالة الدفع للطلب');
      return false;
    } finally {
      isUpdating.value = false;
    }
  }

  // دالة مساعدة لترجمة حالة الطلب
  String translateStatus(String status) {
    switch (status) {
      case 'pending':
      case 'new':
        return 'قيد المراجعة';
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
