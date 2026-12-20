import 'package:get/get.dart';
import 'package:dio/dio.dart';
import '../../../core/network/api_client.dart';
import '../../../core/widgets/sellink_feedback.dart';

class DriverController extends GetxController {
  final ApiClient _apiClient = ApiClient();

  var isLoading = true.obs;
  var isSaving = false.obs;
  var drivers = [].obs;

  static const List<Map<String, String>> availablePermissions = [
    {'key': 'orders.view_assigned', 'label': 'عرض الطلبات المسندة إليه فقط'},
    {'key': 'orders.pickup', 'label': 'استلام الطلب وتحويله إلى "في الطريق"'},
    {'key': 'orders.deliver', 'label': 'تأكيد تسليم الطلب للعميل'},
    {'key': 'orders.verify_pin', 'label': 'اشتراط رمز التسليم (PIN) عند التوصيل'},
    {'key': 'orders.view_map', 'label': 'فتح موقع العميل في خرائط جوجل'},
    {'key': 'orders.call_customer', 'label': 'التواصل مع العميل عبر واتساب/اتصال'},
  ];

  @override
  void onInit() {
    super.onInit();
    fetchDrivers();
  }

  Future<void> fetchDrivers() async {
    try {
      isLoading.value = true;
      final res = await _apiClient.get('/stores/my-store/drivers');
      if (res.statusCode == 200) {
        drivers.value = res.data['data'] ?? [];
      }
    } catch (_) {
      SellinkFeedback.toastError('خطأ', 'تعذر جلب قائمة المناديب');
    } finally {
      isLoading.value = false;
    }
  }

  Future<bool> createDriver({
    required String fullName,
    required String phone,
    required String password,
    required List<String> permissions,
  }) async {
    try {
      isSaving.value = true;
      final res = await _apiClient.post(
        '/stores/my-store/drivers',
        data: {
          'fullName': fullName,
          'phone': phone,
          'password': password,
          'permissions': permissions,
        },
      );
      if (res.statusCode == 201 || res.statusCode == 200) {
        await fetchDrivers();
        await SellinkFeedback.successPopup(
          title: 'تم إنشاء حساب المندوب',
          message: 'تم حفظ حساب المندوب وتعيين صلاحياته بنجاح.',
          autoCloseAfter: const Duration(seconds: 3),
        );
        return true;
      }
      return false;
    } on DioException catch (e) {
      final msg = e.response?.data is Map
          ? (e.response?.data['message'] ?? 'تعذر إنشاء حساب المندوب')
          : 'تعذر إنشاء حساب المندوب';
      SellinkFeedback.toastWarning('تنبيه', msg.toString());
      return false;
    } finally {
      isSaving.value = false;
    }
  }

  Future<void> updateDriver(
    String driverId, {
    String? status,
    List<String>? permissions,
  }) async {
    try {
      isSaving.value = true;
      final data = <String, dynamic>{};
      if (status != null) data['status'] = status;
      if (permissions != null) data['permissions'] = permissions;

      final res = await _apiClient.put('/stores/my-store/drivers/$driverId', data: data);
      if (res.statusCode == 200) {
        SellinkFeedback.toastSuccess('تم التحديث', 'تم تحديث بيانات المندوب');
        await fetchDrivers();
      }
    } catch (_) {
      SellinkFeedback.toastError('خطأ', 'تعذر تحديث بيانات المندوب');
    } finally {
      isSaving.value = false;
    }
  }

  Future<void> deleteDriver(String driverId) async {
    try {
      final res = await _apiClient.delete('/stores/my-store/drivers/$driverId');
      if (res.statusCode == 200) {
        SellinkFeedback.toastSuccess('تم الحذف', 'تم حذف حساب المندوب');
        await fetchDrivers();
      }
    } catch (_) {
      SellinkFeedback.toastError('خطأ', 'تعذر حذف المندوب');
    }
  }
}
