import 'package:get/get.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../core/network/api_client.dart';
import '../../../core/widgets/sellink_feedback.dart';
import '../../auth/controllers/auth_controller.dart';

class FavoriteController extends GetxController {
  final ApiClient _apiClient = ApiClient();

  var isLoading = false.obs;
  var myFavorites = [].obs;

  @override
  void onInit() {
    super.onInit();
    fetchFavorites();
  }

  Future<void> fetchFavorites() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('token');
    if (token == null || token.isEmpty) {
      myFavorites.clear();
      isLoading.value = false;
      return;
    }

    try {
      isLoading.value = true;
      final response = await _apiClient.get('/favorites');
      if (response.statusCode == 200) {
        myFavorites.value = response.data['data'] ?? [];
      }
    } catch (e) {
      if (!ApiClient.isNetworkError(e)) {
        Get.snackbar('خطأ', 'حدث خطأ أثناء جلب المفضلات');
      }
    } finally {
      isLoading.value = false;
    }
  }

  Future<void> toggleFavorite(String productId) async {
    if (Get.isRegistered<AuthController>()) {
      final authController = Get.find<AuthController>();
      if (!authController.requireAuthOrPrompt(actionLabel: 'حفظ المنتجات في المفضلة')) {
        return;
      }
    }

    try {
      final response = await _apiClient.post('/favorites/$productId');
      if (response.statusCode == 200 || response.statusCode == 201) {
        final isFav = response.data['data']['isFavorite'] == true;
        if (isFav) {
          SellinkFeedback.toastSuccess('تم الحفظ', 'تمت إضافة المنتج إلى المفضلة');
          await fetchFavorites();
        } else {
          SellinkFeedback.toastInfo('تمت الإزالة', 'تمت إزالة المنتج من المفضلة');
          myFavorites.removeWhere((item) => item['id'] == productId);
        }
      }
    } catch (e) {
      SellinkFeedback.toastError('خطأ', 'حدث خطأ أثناء تحديث المفضلة');
    }
  }

  bool isFavorite(String productId) {
    return myFavorites.any((item) => item['id'] == productId);
  }
}
