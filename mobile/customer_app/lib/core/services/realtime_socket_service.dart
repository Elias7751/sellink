import 'package:flutter/foundation.dart';
import 'package:get/get.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;
import '../network/api_client.dart';
import '../widgets/sellink_feedback.dart';
import '../../features/notifications/controllers/notification_controller.dart';
import '../../features/orders/controllers/order_controller.dart';

/// يدير اتصال البث الحي (Socket.IO) لتطبيق العميل لتحديث حالة الطلبات والإيصالات لحظياً
class RealtimeSocketService {
  RealtimeSocketService._();
  static final RealtimeSocketService instance = RealtimeSocketService._();

  io.Socket? _socket;
  String? _activeToken;

  String _socketOrigin() {
    final parsed = Uri.tryParse(ApiClient.baseUrl);
    if (parsed != null && parsed.hasScheme) {
      return parsed.origin;
    }
    return kIsWeb ? 'http://localhost:5000' : 'http://10.0.2.2:5000';
  }

  Future<void> connect() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('token');
      if (token == null || token.isEmpty) {
        disconnect();
        return;
      }

      if (_socket != null && _activeToken == token && _socket!.connected) {
        return;
      }

      disconnect();
      _activeToken = token;

      final socket = io.io(
        _socketOrigin(),
        io.OptionBuilder()
            .setTransports(['websocket', 'polling'])
            .setAuth({'token': token})
            .enableReconnection()
            .setReconnectionDelay(2500)
            .build(),
      );

      socket.on('order:status_updated', (data) {
        final map = data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
        final orderNumber = map['orderNumber']?.toString() ?? '';
        final statusLabel = map['statusLabel']?.toString() ?? '';
        final orderId = map['orderId']?.toString() ?? '';

        if (Get.isRegistered<OrderController>()) {
          final orderCtrl = Get.find<OrderController>();
          orderCtrl.fetchMyOrders();
          if (orderId.isNotEmpty &&
              orderCtrl.currentOrder['id']?.toString() == orderId) {
            orderCtrl.fetchOrderDetails(orderId);
          }
        }

        if (orderNumber.isNotEmpty) {
          SellinkFeedback.toastInfo(
            'تحديث حالة الطلب #$orderNumber',
            statusLabel.isNotEmpty ? 'أصبحت حالة طلبك: $statusLabel' : 'تم تحديث حالة طلبك الآن',
          );
        }
      });

      socket.on('order:payment_updated', (data) {
        final map = data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
        final orderId = map['orderId']?.toString() ?? '';
        final orderNumber = map['orderNumber']?.toString() ?? '';
        final pStatus = map['paymentStatus']?.toString() ?? '';

        if (Get.isRegistered<OrderController>()) {
          final orderCtrl = Get.find<OrderController>();
          orderCtrl.fetchMyOrders();
          if (orderId.isNotEmpty &&
              orderCtrl.currentOrder['id']?.toString() == orderId) {
            orderCtrl.fetchOrderDetails(orderId);
          }
        }

        if (pStatus == 'verified') {
          SellinkFeedback.toastSuccess(
            'تم تأكيد الدفع #$orderNumber',
            'تم التحقق من إيصال التحويل بنجاح.',
          );
        } else if (pStatus == 'rejected') {
          SellinkFeedback.toastWarning(
            'ملاحظة على الإيصال #$orderNumber',
            'يرجى مراجعة حالة الدفع وإعادة إرفاق الإيصال.',
          );
        }
      });

      socket.on('notification:new', (data) {
        if (Get.isRegistered<NotificationController>()) {
          Get.find<NotificationController>().fetchNotifications();
        }
      });

      socket.connect();
      _socket = socket;
    } catch (e) {
      debugPrint('Customer socket init error: $e');
    }
  }

  void disconnect() {
    _socket?.dispose();
    _socket = null;
    _activeToken = null;
  }
}
