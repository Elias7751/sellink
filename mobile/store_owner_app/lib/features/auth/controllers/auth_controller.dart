import 'dart:convert';
import 'package:get/get.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:dio/dio.dart';
import '../../../core/network/api_client.dart';
import '../../../core/widgets/sellink_feedback.dart';
import '../../../core/services/firebase_messaging_service.dart';
import '../../../core/services/realtime_socket_service.dart';
import '../../../routes/app_pages.dart';

class AuthController extends GetxController {
  final ApiClient _apiClient = ApiClient();

  var isLoading = false.obs;
  var currentUser = {}.obs;
  var currentStore = {}.obs;

  @override
  void onInit() {
    super.onInit();
    checkLoginStatus();
    
    // Initialize Firebase Messaging
    final messagingService = FirebaseMessagingService();
    messagingService.init();
  }

  Future<void> checkLoginStatus() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('token');

    if (token != null) {
      await fetchUserData();
    }
  }

  Future<bool> checkLoginStatusAndReturn() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('token');

    if (token != null) {
      try {
        await fetchUserData();
        return currentUser.isNotEmpty;
      } catch (_) {
        return false;
      }
    }
    return false;
  }

  Future<void> login(String phone, String password) async {
    try {
      isLoading.value = true;

      final response = await _apiClient.post(
        '/auth/login',
        data: {'phone': phone, 'password': password},
      );

      if (response.statusCode == 200) {
        var responseData = response.data;
        if (responseData is String) {
          responseData = jsonDecode(responseData);
        }
        final data = responseData['data'];
        final token = data['token'];
        final user = data['user'];

        // التحقق من أن المستخدم تاجر أو مندوب متجر أو مدير
        if (user['role'] != 'store_owner' && user['role'] != 'store_driver' && user['role'] != 'admin') {
          SellinkFeedback.toastError('غير مصرح', 'هذا الحساب ليس حساب تاجر أو مندوب');
          return;
        }

        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('token', token);
        await prefs.setString('cached_store_owner_user_v1', jsonEncode(user));

        currentUser.value = user;
        RealtimeSocketService.instance.connect();
        FirebaseMessagingService().syncToken();

        SellinkFeedback.toastSuccess('أهلاً بك', 'تم تسجيل الدخول بنجاح');
        await fetchStoreData();
      }
    } on DioException catch (e) {
      String errorMessage = 'حدث خطأ غير متوقع';
      if (e.response == null) {
        errorMessage = 'تعذر الاتصال بالخادم، يرجى التأكد من تشغيل السيرفر';
      } else if (e.response?.data != null) {
        var responseData = e.response?.data;
        if (responseData is String) {
          try {
            responseData = jsonDecode(responseData);
          } catch (_) {}
        }
        if (responseData is Map) {
          errorMessage = responseData['message'] ?? errorMessage;
        } else if (responseData is String) {
          errorMessage = responseData;
        }
      }
      SellinkFeedback.toastError('خطأ في الدخول', errorMessage);
    } finally {
      isLoading.value = false;
    }
  }

  // تسجيل مستخدم جديد كتاجر
  Future<void> registerUser(
    String fullName,
    String phone,
    String password, {
    String? email,
  }) async {
    try {
      isLoading.value = true;

      final payload = <String, dynamic>{
        'fullName': fullName.trim(),
        'phone': phone.trim(),
        'password': password,
        'role': 'store_owner',
      };
      if (email != null && email.trim().isNotEmpty) {
        payload['email'] = email.trim();
      }

      final registerResponse = await _apiClient.post(
        '/auth/register',
        data: payload,
      );

      if (registerResponse.statusCode == 201) {
        var registerData = registerResponse.data;
        if (registerData is String) {
          registerData = jsonDecode(registerData);
        }
        final data = registerData['data'];
        final token = data['token'];
        final user = data['user'];

        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('token', token);
        await prefs.setString('cached_store_owner_user_v1', jsonEncode(user));
        currentUser.value = user;
        RealtimeSocketService.instance.connect();
        FirebaseMessagingService().syncToken();

        Get.offAllNamed(Routes.ONBOARDING);
        await SellinkFeedback.successPopup(
          title: 'تم إنشاء الحساب بنجاح!',
          message: 'مرحباً بك شريكنا الجديد. لنكمل الآن بيانات متجرك في خطوة سريعة.',
          badgeText: 'حساب تاجر جديد',
          buttonText: 'إكمال التهيئة',
        );
      }
    } on DioException catch (e) {
      String errorMessage = 'حدث خطأ غير متوقع';
      if (e.response == null) {
        errorMessage = 'تعذر الاتصال بالخادم، يرجى التأكد من تشغيل السيرفر';
      } else if (e.response?.data != null) {
        var responseData = e.response?.data;
        if (responseData is String) {
          try {
            responseData = jsonDecode(responseData);
          } catch (_) {}
        }
        if (responseData is Map) {
          errorMessage = responseData['message'] ?? errorMessage;
        } else if (responseData is String) {
          errorMessage = responseData;
        }
      }
      SellinkFeedback.toastError('خطأ', errorMessage);
    } finally {
      isLoading.value = false;
    }
  }

  Future<void> fetchUserData() async {
    final prefs = await SharedPreferences.getInstance();
    try {
      final response = await _apiClient.get('/auth/me');
      if (response.statusCode == 200) {
        var responseData = response.data;
        if (responseData is String) {
          responseData = jsonDecode(responseData);
        }
        final user = Map<String, dynamic>.from(responseData['data'] ?? {});
        if (user['role'] == 'store_owner' || user['role'] == 'store_driver' || user['role'] == 'admin') {
          currentUser.value = user;
          await prefs.setString('cached_store_owner_user_v1', jsonEncode(user));
          RealtimeSocketService.instance.connect();
          FirebaseMessagingService().syncToken();
          await fetchStoreData();
        } else {
          SellinkFeedback.toastError('خطأ صلاحيات', 'هذا الحساب ليس حساب تاجر');
          logout();
        }
      }
    } on DioException catch (e) {
      if (ApiClient.isNetworkError(e)) {
        final rawUser = prefs.getString('cached_store_owner_user_v1');
        if (rawUser != null && rawUser.isNotEmpty) {
          try {
            currentUser.value = Map<String, dynamic>.from(jsonDecode(rawUser));
          } catch (_) {}
        }
        await fetchStoreData();
        return;
      }
      if (e.response?.statusCode == 401 || e.response?.statusCode == 403) {
        logout();
        return;
      }
      SellinkFeedback.toastError('تعذر الدخول', e.message ?? 'تعذر التحقق من بيانات الحساب');
    } catch (_) {
      // الاحتفاظ بالجلسة عند أخطاء الشبكة غير المتوقعة
    }
  }

  Future<void> fetchStoreData() async {
    final prefs = await SharedPreferences.getInstance();
    try {
      final response = await _apiClient.get('/stores/my-store');
      if (response.statusCode == 200) {
        var responseData = response.data;
        if (responseData is String) {
          responseData = jsonDecode(responseData);
        }
        final store = Map<String, dynamic>.from(responseData['data'] ?? {});
        currentStore.value = store;
        await prefs.setString('cached_store_owner_store_v1', jsonEncode(store));

        // التوجيه بناءً على حالة المتجر
        if (currentStore['status'] == 'blocked') {
          SellinkFeedback.toastError('تنبيه', 'تم حظر متجرك من قبل الإدارة. يرجى التواصل مع الدعم.');
          logout();
        } else {
          Get.offAllNamed(Routes.MAIN);
        }
      }
    } on DioException catch (e) {
      if (ApiClient.isNetworkError(e)) {
        final rawStore = prefs.getString('cached_store_owner_store_v1');
        if (rawStore != null && rawStore.isNotEmpty) {
          try {
            currentStore.value = Map<String, dynamic>.from(jsonDecode(rawStore));
          } catch (_) {}
        }
        if (currentUser.isNotEmpty || currentStore.isNotEmpty) {
          Get.offAllNamed(Routes.MAIN);
        } else {
          Get.offAllNamed(Routes.MAIN);
        }
        return;
      }
      if (e.response?.statusCode == 404) {
        // لا يوجد متجر مرتبط، التوجيه لصفحة التهيئة
        Get.offAllNamed(Routes.ONBOARDING);
      } else if (e.response?.statusCode == 401) {
        logout();
      } else {
        SellinkFeedback.toastError('خطأ', e.message ?? 'تعذر جلب بيانات المتجر');
      }
    } catch (_) {}
  }

  // طلب استعادة كلمة المرور
  Future<Map<String, dynamic>?> requestPasswordReset(String identifier) async {
    try {
      isLoading.value = true;
      final response = await _apiClient.post(
        '/auth/forgot-password',
        data: {'identifier': identifier.trim()},
      );
      if (response.statusCode == 200) {
        var responseData = response.data;
        if (responseData is String) responseData = jsonDecode(responseData);
        final data = responseData['data'] is Map
            ? Map<String, dynamic>.from(responseData['data'])
            : <String, dynamic>{};
        return {
          ...data,
          'message': responseData['message']?.toString() ?? '',
        };
      }
    } on DioException catch (e) {
      final msg = e.response?.data is Map
          ? (e.response?.data['message']?.toString() ?? 'تعذر إرسال الطلب')
          : 'تعذر إرسال طلب استعادة كلمة المرور';
      Get.snackbar('خطأ', msg, snackPosition: SnackPosition.BOTTOM);
    } finally {
      isLoading.value = false;
    }
    return null;
  }

  // تأكيد OTP وإعادة تعيين كلمة المرور
  Future<bool> resetPasswordWithOtp({
    required String identifier,
    required String otp,
    required String newPassword,
  }) async {
    try {
      isLoading.value = true;
      final response = await _apiClient.post(
        '/auth/reset-password',
        data: {
          'identifier': identifier.trim(),
          'otp': otp.trim(),
          'newPassword': newPassword,
        },
      );
      if (response.statusCode == 200) {
        Get.snackbar('نجاح', 'تم تغيير كلمة المرور بنجاح');
        return true;
      }
    } on DioException catch (e) {
      final msg = e.response?.data is Map
          ? (e.response?.data['message']?.toString() ?? 'تعذر إعادة تعيين كلمة المرور')
          : 'تعذر إعادة تعيين كلمة المرور';
      Get.snackbar('خطأ', msg, snackPosition: SnackPosition.BOTTOM);
    } finally {
      isLoading.value = false;
    }
    return false;
  }

  Future<void> logout() async {
    RealtimeSocketService.instance.disconnect();
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('token');
    await prefs.remove('cached_store_owner_user_v1');
    await prefs.remove('cached_store_owner_store_v1');
    currentUser.value = {};
    currentStore.value = {};
    Get.offAllNamed(Routes.LOGIN);
  }

  // حذف الحساب
  Future<void> deleteAccount() async {
    try {
      isLoading.value = true;
      final response = await _apiClient.delete('/auth/delete-account');
      
      if (response.statusCode == 200) {
        Get.snackbar('نجاح', 'تم حذف الحساب بنجاح');
        await logout();
      }
    } catch (e) {
      Get.snackbar('خطأ', 'حدث خطأ أثناء حذف الحساب');
    } finally {
      isLoading.value = false;
    }
  }
}
