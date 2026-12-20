import 'dart:convert';
import 'package:flutter/material.dart';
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
  var currentUser = <String, dynamic>{}.obs;

  bool get isLoggedIn => currentUser.isNotEmpty;

  @override
  void onInit() {
    super.onInit();
    checkLoginStatus();

    try {
      final messagingService = FirebaseMessagingService();
      messagingService.init();
    } catch (e) {
      debugPrint('Messaging init error: $e');
    }
  }

  // التحقق مما إذا كان المستخدم مسجلاً للدخول مسبقاً
  Future<void> checkLoginStatus() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('token');

    if (token != null && token.isNotEmpty) {
      await fetchUserData(navigateToMain: false);
    }
  }

  Future<bool> checkLoginStatusAndReturn() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('token');

    if (token != null && token.isNotEmpty) {
      return await fetchUserData(navigateToMain: false);
    }
    return false;
  }

  String _extractErrorMessage(dynamic e, String fallback) {
    if (e is DioException && e.response?.data != null) {
      var responseData = e.response?.data;
      if (responseData is String) {
        try {
          responseData = jsonDecode(responseData);
        } catch (_) {}
      }
      if (responseData is Map && responseData['message'] != null) {
        return responseData['message'].toString();
      } else if (responseData is String && responseData.isNotEmpty) {
        return responseData;
      }
    }
    if (e is DioException && e.message != null && e.message!.isNotEmpty) {
      return e.message!;
    }
    return fallback;
  }

  // تسجيل الدخول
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
        final user = Map<String, dynamic>.from(data['user'] ?? {});

        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('token', token);
        await prefs.setString('cached_customer_user_v1', jsonEncode(user));

        currentUser.value = user;
        RealtimeSocketService.instance.connect();
        FirebaseMessagingService().syncToken();

        SellinkFeedback.toastSuccess('مرحباً بك', 'تم تسجيل الدخول بنجاح');
        Get.offAllNamed(Routes.MAIN);
      }
    } catch (e) {
      SellinkFeedback.toastError(
        'خطأ في الدخول',
        _extractErrorMessage(e, 'حدث خطأ غير متوقع'),
      );
    } finally {
      isLoading.value = false;
    }
  }

  // إنشاء حساب جديد
  Future<void> register(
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
        'role': 'customer',
      };
      if (email != null && email.trim().isNotEmpty) {
        payload['email'] = email.trim();
      }

      final response = await _apiClient.post('/auth/register', data: payload);

      if (response.statusCode == 201) {
        var responseData = response.data;
        if (responseData is String) {
          responseData = jsonDecode(responseData);
        }
        final data = responseData['data'];
        final token = data['token'];
        final user = Map<String, dynamic>.from(data['user'] ?? {});

        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('token', token);
        await prefs.setString('cached_customer_user_v1', jsonEncode(user));

        currentUser.value = user;
        RealtimeSocketService.instance.connect();
        FirebaseMessagingService().syncToken();

        Get.offAllNamed(Routes.MAIN);
        await SellinkFeedback.successPopup(
          title: 'مرحباً بك في Sellink!',
          message: 'تم إنشاء حسابك بنجاح، يمكنك الآن تصفح المتاجر والطلب بسهولة.',
          badgeText: 'حساب جديد',
          buttonText: 'ابدأ التسوق',
        );
      }
    } catch (e) {
      SellinkFeedback.toastError(
        'تعذر إنشاء الحساب',
        _extractErrorMessage(e, 'حدث خطأ غير متوقع'),
      );
    } finally {
      isLoading.value = false;
    }
  }

  // طلب استعادة كلمة المرور (بريد إلكتروني آلي أو طلب للإدارة برقم الهاتف)
  Future<Map<String, dynamic>?> requestPasswordReset(String identifier) async {
    try {
      isLoading.value = true;
      final response = await _apiClient.post(
        '/auth/forgot-password',
        data: {'identifier': identifier.trim()},
      );

      if (response.statusCode == 200) {
        var responseData = response.data;
        if (responseData is String) {
          responseData = jsonDecode(responseData);
        }
        final data = responseData['data'] is Map
            ? Map<String, dynamic>.from(responseData['data'])
            : <String, dynamic>{};
        return {
          ...data,
          'message': responseData['message']?.toString() ?? '',
        };
      }
    } catch (e) {
      Get.snackbar(
        'خطأ',
        _extractErrorMessage(e, 'تعذر إرسال طلب استعادة كلمة المرور'),
        snackPosition: SnackPosition.BOTTOM,
      );
    } finally {
      isLoading.value = false;
    }
    return null;
  }

  // تأكيد رمز التحقق وإعادة تعيين كلمة المرور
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
        Get.snackbar(
          'نجاح',
          'تم تغيير كلمة المرور بنجاح، يمكنك تسجيل الدخول الآن',
          snackPosition: SnackPosition.BOTTOM,
        );
        return true;
      }
    } catch (e) {
      Get.snackbar(
        'خطأ',
        _extractErrorMessage(e, 'تعذر إعادة تعيين كلمة المرور'),
        snackPosition: SnackPosition.BOTTOM,
      );
    } finally {
      isLoading.value = false;
    }
    return false;
  }

  // جلب بيانات المستخدم الحالي
  Future<bool> fetchUserData({bool navigateToMain = false}) async {
    final prefs = await SharedPreferences.getInstance();
    try {
      final response = await _apiClient.get('/auth/me');
      if (response.statusCode == 200) {
        var responseData = response.data;
        if (responseData is String) {
          responseData = jsonDecode(responseData);
        }
        final userMap = Map<String, dynamic>.from(responseData['data'] ?? {});
        currentUser.value = userMap;
        await prefs.setString('cached_customer_user_v1', jsonEncode(userMap));
        RealtimeSocketService.instance.connect();
        FirebaseMessagingService().syncToken();
        if (navigateToMain) {
          Get.offAllNamed(Routes.MAIN);
        }
        return true;
      }
    } catch (e) {
      if (ApiClient.isNetworkError(e)) {
        final rawCached = prefs.getString('cached_customer_user_v1');
        if (rawCached != null && rawCached.isNotEmpty) {
          try {
            currentUser.value = Map<String, dynamic>.from(jsonDecode(rawCached));
          } catch (_) {}
        }
        if (navigateToMain) {
          Get.offAllNamed(Routes.MAIN);
        }
        return currentUser.isNotEmpty;
      }
      await prefs.remove('token');
      await prefs.remove('cached_customer_user_v1');
      currentUser.value = {};
    }
    return false;
  }

  // التحقق من تسجيل الدخول قبل الإجراءات المحمية (إتمام الطلب، المفضلة، التذاكر...)
  bool requireAuthOrPrompt({String actionLabel = 'متابعة هذا الإجراء'}) {
    if (isLoggedIn) return true;
    Get.defaultDialog(
      title: 'تسجيل الدخول مطلوب',
      middleText: 'يرجى تسجيل الدخول أو إنشاء حساب جديد لـ$actionLabel.',
      textConfirm: 'تسجيل الدخول',
      textCancel: 'لاحقاً',
      confirmTextColor: Colors.white,
      buttonColor: const Color(0xFF059669),
      onConfirm: () {
        Get.back();
        Get.toNamed(Routes.LOGIN);
      },
    );
    return false;
  }

  // تسجيل الخروج
  Future<void> logout() async {
    RealtimeSocketService.instance.disconnect();
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('token');
    await prefs.remove('cached_customer_user_v1');
    currentUser.value = {};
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
