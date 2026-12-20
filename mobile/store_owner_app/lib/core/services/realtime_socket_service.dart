import 'package:flutter/foundation.dart';
import 'package:get/get.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;
import '../network/api_client.dart';
import '../widgets/sellink_feedback.dart';
import '../../features/dashboard/controllers/dashboard_controller.dart';
import '../../features/notifications/controllers/notification_controller.dart';
import '../../features/orders/controllers/order_controller.dart';

/// يدير اتصال البث الحي (Socket.IO) لتطبيق التاجر لاستقبال الطلبات والإيصالات لحظياً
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

  void _refreshMerchantData({String? orderId}) {
    if (Get.isRegistered<DashboardController>()) {
      Get.find<DashboardController>().fetchDashboardData();
    }
    if (Get.isRegistered<OrderController>()) {
      final orderCtrl = Get.find<OrderController>();
      orderCtrl.fetchStoreOrders();
      if (orderId != null &&
          orderId.isNotEmpty &&
          orderCtrl.currentOrder['id']?.toString() == orderId) {
        orderCtrl.fetchOrderDetails(orderId);
      }
    }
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

      socket.on('order:created', (data) {
        final map = data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
        final orderNumber = map['orderNumber']?.toString() ?? '';
        final total = map['totalAmount']?.toString() ?? '';

        _refreshMerchantData();
        SellinkFeedback.toastSuccess(
          'طلب جديد #$orderNumber',
          total.isNotEmpty
              ? 'وصل طلب جديد بقيمة $total ريال!'
              : 'وصل طلب جديد لمتجرك الآن!',
        );
      });

      socket.on('order:payment_updated', (data) {
        final map = data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
        final orderId = map['orderId']?.toString() ?? '';
        final orderNumber = map['orderNumber']?.toString() ?? '';
        final pStatus = map['paymentStatus']?.toString() ?? '';

        _refreshMerchantData(orderId: orderId);
        if (pStatus == 'pending_verification') {
          SellinkFeedback.toastInfo(
            'إيصال دفع جديد #$orderNumber',
            'أرفق العميل إيصال حوالة وبانتظار تأكيدك.',
          );
        }
      });

      socket.on('order:status_updated', (data) {
        final map = data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
        _refreshMerchantData(orderId: map['orderId']?.toString());
      });

      socket.on('order:assigned', (data) {
        final map = data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
        _refreshMerchantData(orderId: map['orderId']?.toString());
        SellinkFeedback.toastInfo(
          'طلب مسند للتوصيل #${map['orderNumber'] ?? ''}',
          'تم إسناد طلب جديد لك للتوصيل.',
        );
      });

      socket.on('notification:new', (_) {
        if (Get.isRegistered<NotificationController>()) {
          Get.find<NotificationController>().fetchNotifications();
        }
      });

      socket.connect();
      _socket = socket;
    } catch (e) {
      debugPrint('Merchant socket init error: $e');
    }
  }

  void disconnect() {
    _socket?.dispose();
    _socket = null;
    _activeToken = null;
  }
}
