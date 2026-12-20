import 'package:flutter/foundation.dart' show debugPrint, kIsWeb;
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:get/get.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../network/api_client.dart';
import '../widgets/sellink_feedback.dart';
import '../../features/dashboard/controllers/dashboard_controller.dart';
import '../../features/notifications/controllers/notification_controller.dart';
import '../../features/orders/controllers/order_controller.dart';
import '../../routes/app_pages.dart';

class FirebaseMessagingService {
  FirebaseMessaging get _firebaseMessaging => FirebaseMessaging.instance;
  final ApiClient _apiClient = ApiClient();

  Future<void> init() async {
    if (kIsWeb) return;
    try {
      final settings = await _firebaseMessaging.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );

      if (settings.authorizationStatus == AuthorizationStatus.authorized ||
          settings.authorizationStatus == AuthorizationStatus.provisional) {
        await syncToken();

        _firebaseMessaging.onTokenRefresh.listen((newToken) {
          _sendTokenToServer(newToken);
        });

        FirebaseMessaging.onMessage.listen((RemoteMessage message) {
          final orderId = message.data['orderId']?.toString() ?? '';
          if (Get.isRegistered<DashboardController>()) {
            Get.find<DashboardController>().fetchDashboardData();
          }
          if (Get.isRegistered<OrderController>()) {
            final orderCtrl = Get.find<OrderController>();
            orderCtrl.fetchStoreOrders();
            if (orderId.isNotEmpty &&
                orderCtrl.currentOrder['id']?.toString() == orderId) {
              orderCtrl.fetchOrderDetails(orderId);
            }
          }
          if (Get.isRegistered<NotificationController>()) {
            Get.find<NotificationController>().fetchNotifications();
          }
          if (message.notification != null) {
            SellinkFeedback.toastInfo(
              message.notification!.title ?? 'إشعار جديد',
              message.notification!.body ?? '',
            );
          }
        });

        FirebaseMessaging.onMessageOpenedApp.listen(_handleNotificationTap);
        final initialMsg = await _firebaseMessaging.getInitialMessage();
        if (initialMsg != null) {
          _handleNotificationTap(initialMsg);
        }
      }
    } catch (e) {
      debugPrint('FCM init skipped: $e');
    }
  }

  void _handleNotificationTap(RemoteMessage message) {
    final orderId = message.data['orderId']?.toString() ?? '';
    if (orderId.isNotEmpty) {
      Get.toNamed(Routes.ORDER_DETAILS, arguments: {'orderId': orderId});
    }
  }

  Future<void> syncToken() async {
    if (kIsWeb) return;
    try {
      final token = await _firebaseMessaging.getToken();
      if (token != null && token.isNotEmpty) {
        await _sendTokenToServer(token);
      }
    } catch (e) {
      debugPrint('FCM syncToken error: $e');
    }
  }

  Future<void> _sendTokenToServer(String token) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final authToken = prefs.getString('token');

      if (authToken != null && authToken.isNotEmpty) {
        await _apiClient.put(
          '/auth/update-fcm-token',
          data: {'fcmToken': token},
        );
      }
    } catch (e) {
      debugPrint('Failed to send FCM token to server: $e');
    }
  }
}
