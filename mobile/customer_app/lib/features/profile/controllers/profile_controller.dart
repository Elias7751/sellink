import 'package:get/get.dart';
import '../../../core/network/api_client.dart';
import '../../../core/widgets/sellink_feedback.dart';
import '../../auth/controllers/auth_controller.dart';

class ProfileController extends GetxController {
  final ApiClient _apiClient = ApiClient();
  final AuthController authController = Get.find<AuthController>();

  var isLoading = false.obs;
  var myTickets = [].obs;

  @override
  void onInit() {
    super.onInit();
    fetchMyTickets();
  }

  // تحديث بيانات الملف الشخصي
  Future<void> updateProfile(String fullName, String phone) async {
    try {
      isLoading.value = true;

      final response = await _apiClient.put(
        '/auth/update-details',
        data: {'fullName': fullName, 'phone': phone},
      );

      if (response.statusCode == 200) {
        // تحديث البيانات محلياً
        authController.currentUser.value = response.data['data'];
        await SellinkFeedback.successPopup(
          title: 'تم تحديث الحساب',
          message: 'تم حفظ بياناتك الشخصية بنجاح.',
          autoCloseAfter: const Duration(seconds: 3),
        );
      }
    } catch (e) {
      SellinkFeedback.toastError('خطأ', 'حدث خطأ أثناء تحديث البيانات');
    } finally {
      isLoading.value = false;
    }
  }

  // جلب تذاكر الدعم الفني
  Future<void> fetchMyTickets() async {
    try {
      isLoading.value = true;

      final response = await _apiClient.get('/support/tickets/my');
      if (response.statusCode == 200) {
        myTickets.value = response.data['data'];
      }
    } catch (e) {
      Get.snackbar('خطأ', 'حدث خطأ أثناء جلب التذاكر');
    } finally {
      isLoading.value = false;
    }
  }

  // إنشاء تذكرة جديدة
  Future<void> createTicket(String subject, String message) async {
    try {
      isLoading.value = true;

      final response = await _apiClient.post(
        '/support/tickets',
        data: {'subject': subject, 'message': message},
      );

      if (response.statusCode == 201) {
        fetchMyTickets(); // تحديث القائمة
        Get.back(); // العودة للشاشة السابقة
        await SellinkFeedback.successPopup(
          title: 'تم إرسال التذكرة بنجاح',
          message: 'تم استلام تذكرة الدعم الفني وسيقوم فريقنا بالرد عليك قريباً.',
          badgeText: 'الدعم الفني',
        );
      }
    } catch (e) {
      SellinkFeedback.toastError('خطأ', 'حدث خطأ أثناء إرسال التذكرة');
    } finally {
      isLoading.value = false;
    }
  }
}
