import 'package:get/get.dart';
import 'package:dio/dio.dart';
import '../../../core/network/api_client.dart';
import '../../../core/widgets/sellink_feedback.dart';

class CouponController extends GetxController {
  final ApiClient _apiClient = ApiClient();

  var isLoading = true.obs;
  var isSaving = false.obs;
  var coupons = [].obs;

  @override
  void onInit() {
    super.onInit();
    fetchStoreCoupons();
  }

  Future<void> fetchStoreCoupons() async {
    try {
      isLoading.value = true;
      final res = await _apiClient.get('/coupons/store');
      if (res.statusCode == 200) {
        final data = res.data['data'];
        if (data is List) {
          coupons.value = data;
        } else if (data is Map && data['items'] is List) {
          coupons.value = data['items'];
        } else {
          coupons.value = [];
        }
      }
    } catch (_) {
      SellinkFeedback.toastError('خطأ', 'تعذر جلب كوبونات المتجر');
    } finally {
      isLoading.value = false;
    }
  }

  Future<bool> createCoupon(Map<String, dynamic> payload) async {
    try {
      isSaving.value = true;
      final res = await _apiClient.post('/coupons/store', data: payload);
      if (res.statusCode == 201 || res.statusCode == 200) {
        await fetchStoreCoupons();
        await SellinkFeedback.successPopup(
          title: 'تم إنشاء الكوبون',
          message: 'أصبح كوبون الخصم مفعّلاً وجاهزاً للاستخدام.',
          autoCloseAfter: const Duration(seconds: 3),
        );
        return true;
      }
      return false;
    } on DioException catch (e) {
      final msg = e.response?.data is Map
          ? (e.response?.data['message'] ?? 'تعذر إنشاء الكوبون')
          : 'تعذر إنشاء الكوبون';
      SellinkFeedback.toastWarning('تنبيه', msg.toString());
      return false;
    } finally {
      isSaving.value = false;
    }
  }

  Future<void> toggleCouponStatus(String id, bool isActive) async {
    try {
      final res = await _apiClient.put(
        '/coupons/store/$id',
        data: {'isActive': isActive},
      );
      if (res.statusCode == 200) {
        await fetchStoreCoupons();
      }
    } catch (_) {
      SellinkFeedback.toastError('خطأ', 'تعذر تحديث حالة الكوبون');
    }
  }
}
