import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:dio/dio.dart';
import 'package:get/get.dart' hide Response, FormData, MultipartFile;
import 'package:shared_preferences/shared_preferences.dart';
import '../widgets/sellink_feedback.dart';

class ApiClient {
  static const String _envBaseUrl = String.fromEnvironment('API_BASE_URL');
  static final RxBool isOffline = false.obs;
  static DateTime? _lastWeakNetToastAt;

  static bool isNetworkError(dynamic error) {
    if (error is! DioException) return false;
    return error.type == DioExceptionType.connectionError ||
        error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.sendTimeout ||
        (error.type == DioExceptionType.unknown && error.response == null);
  }

  static void _notifyWeakNetwork({bool offline = false}) {
    final now = DateTime.now();
    if (_lastWeakNetToastAt != null &&
        now.difference(_lastWeakNetToastAt!) < const Duration(seconds: 25)) {
      return;
    }
    _lastWeakNetToastAt = now;
    if (offline) {
      SellinkFeedback.toastWarning(
        'انقطاع أو ضعف الاتصال',
        'تعذر الوصول للخادم، تأكد من اتصالك بالإنترنت',
      );
    } else {
      SellinkFeedback.toastWarning(
        'اتصال الإنترنت ضعيف',
        'الشبكة بطيئة حالياً، يتم تحميل البيانات تدريجياً...',
      );
    }
  }

  static String get baseUrl => _envBaseUrl.isNotEmpty
      ? _envBaseUrl
      : (kIsWeb ? 'http://localhost:5000/api/v1' : 'http://10.0.2.2:5000/api/v1');

  static String resolveMediaUrl(String? raw) {
    final value = raw?.trim() ?? '';
    if (value.isEmpty) return '';
    if (value.startsWith('data:image') ||
        value.startsWith('http://') ||
        value.startsWith('https://')) {
      return value;
    }
    if (value.startsWith('/')) {
      final parsed = Uri.tryParse(baseUrl);
      if (parsed != null && parsed.hasScheme) {
        return '${parsed.origin}$value';
      }
    }
    return value;
  }
  late Dio dio;

  ApiClient() {
    dio = Dio(
      BaseOptions(
        baseUrl: baseUrl,
        connectTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 25),
        sendTimeout: const Duration(seconds: 25),
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      ),
    );

    // إضافة Interceptor لإرفاق التوكن ومراقبة سرعة الاتصال ومعالجة انقطاع الشبكة
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          options.extra['_startTimeMs'] = DateTime.now().millisecondsSinceEpoch;
          final prefs = await SharedPreferences.getInstance();
          final token = prefs.getString('token');
          if (token != null) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          return handler.next(options);
        },
        onResponse: (response, handler) {
          isOffline.value = false;
          final startMs = response.requestOptions.extra['_startTimeMs'] as int?;
          if (startMs != null) {
            final elapsed = DateTime.now().millisecondsSinceEpoch - startMs;
            if (elapsed >= 4000) {
              _notifyWeakNetwork();
            }
          }
          return handler.next(response);
        },
        onError: (DioException e, handler) async {
          if (e.type == DioExceptionType.connectionTimeout ||
              e.type == DioExceptionType.receiveTimeout ||
              e.type == DioExceptionType.sendTimeout) {
            isOffline.value = true;
            _notifyWeakNetwork();
          } else if (e.type == DioExceptionType.connectionError ||
              (e.type == DioExceptionType.unknown && e.response == null)) {
            isOffline.value = true;
            _notifyWeakNetwork(offline: true);
          } else if (e.response != null) {
            isOffline.value = false;
          }

          // التعامل مع انتهاء صلاحية التوكن (401)
          if (e.response?.statusCode == 401) {
            final prefs = await SharedPreferences.getInstance();
            await prefs.remove('token');
            await prefs.remove('user');
          }

          // توليد رسالة خطأ واضحة باللغة العربية
          final String friendlyMessage = getFriendlyErrorMessage(e);

          final customError = DioException(
            requestOptions: e.requestOptions,
            response: e.response,
            type: e.type,
            error: friendlyMessage,
            message: friendlyMessage,
          );

          return handler.next(customError);
        },
      ),
    );
  }

  static String getFriendlyErrorMessage(DioException e) {
    if (e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.sendTimeout ||
        e.type == DioExceptionType.receiveTimeout) {
      return 'انتهت مهلة الاتصال بالسيرفر. يرجى التحقق من اتصال الإنترنت والمحاولة مجدداً.';
    }

    if (e.type == DioExceptionType.connectionError) {
      return 'تعذر الاتصال بالسيرفر. يرجى التأكد من اتصالك بالإنترنت.';
    }

    if (e.response != null) {
      final statusCode = e.response?.statusCode;
      final data = e.response?.data;

      if (data is Map && data['message'] != null) {
        return data['message'].toString();
      }

      if (statusCode == 401) {
        return 'انتهت جلستك، يرجى تسجيل الدخول مجدداً.';
      } else if (statusCode == 403) {
        return 'غير مصرح لك بالوصول لهذا الإجراء.';
      } else if (statusCode == 404) {
        return 'البيانات المطلوبة غير موجودة.';
      } else if (statusCode != null && statusCode >= 500) {
        return 'حدث خطأ مؤقت في السيرفر. يرجى المحاولة بعد قليل.';
      }
    }

    return 'حدث خطأ في الاتصال. يرجى المحاولة مجدداً.';
  }

  // دوال مساعدة للطلبات
  Future<Response> get(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    return await dio.get(path, queryParameters: queryParameters);
  }

  Future<Response> post(String path, {dynamic data}) async {
    return await dio.post(path, data: data);
  }

  Future<Response> put(String path, {dynamic data}) async {
    return await dio.put(path, data: data);
  }

  Future<Response> delete(String path) async {
    return await dio.delete(path);
  }
}
