import 'package:flutter/material.dart';
import 'package:get/get.dart';
import '../../../core/network/api_client.dart';
import '../../../core/widgets/sellink_feedback.dart';

class SupportController extends GetxController {
  final ApiClient _apiClient = ApiClient();

  var tickets = [].obs;
  var currentTicket = {}.obs;
  var isLoading = false.obs;
  var isReplying = false.obs;

  @override
  void onInit() {
    super.onInit();
    fetchMyTickets();
  }

  Future<void> fetchMyTickets() async {
    isLoading.value = true;
    try {
      final response = await _apiClient.dio.get('/support/tickets');
      if (response.statusCode == 200) {
        tickets.value = response.data['data'] ?? [];
      }
    } catch (e) {
      debugPrint('Error fetching tickets: $e');
    } finally {
      isLoading.value = false;
    }
  }

  Future<void> fetchTicketDetails(String id) async {
    isLoading.value = true;
    try {
      final response = await _apiClient.dio.get('/support/tickets/$id');
      if (response.statusCode == 200) {
        currentTicket.value = response.data['data'] ?? {};
      }
    } catch (e) {
      debugPrint('Error fetching ticket details: $e');
    } finally {
      isLoading.value = false;
    }
  }

  Future<bool> createTicket(String title, String description, String priority) async {
    isLoading.value = true;
    try {
      final response = await _apiClient.dio.post(
        '/support/tickets',
        data: {
          'title': title,
          'description': description,
          'priority': priority,
        },
      );

      if (response.statusCode == 201 || response.statusCode == 200) {
        fetchMyTickets();
        await SellinkFeedback.successPopup(
          title: 'تم إرسال التذكرة',
          message: 'تم استلام تذكرة الدعم الفني وسيتواصل معك الفريق قريباً.',
          autoCloseAfter: const Duration(seconds: 3),
        );
        return true;
      } else {
        SellinkFeedback.toastError('خطأ', 'حدث خطأ أثناء إنشاء التذكرة');
        return false;
      }
    } catch (e) {
      debugPrint('Error creating ticket: $e');
      SellinkFeedback.toastError('خطأ', 'حدث خطأ في الاتصال');
      return false;
    } finally {
      isLoading.value = false;
    }
  }

  Future<bool> replyToTicket(String id, String message) async {
    isReplying.value = true;
    try {
      final response = await _apiClient.dio.post(
        '/support/tickets/$id/reply',
        data: {'message': message},
      );

      if (response.statusCode == 201 || response.statusCode == 200) {
        fetchTicketDetails(id);
        return true;
      } else {
        SellinkFeedback.toastError('خطأ', 'حدث خطأ أثناء إرسال الرد');
        return false;
      }
    } catch (e) {
      debugPrint('Error replying to ticket: $e');
      SellinkFeedback.toastError('خطأ', 'حدث خطأ في الاتصال');
      return false;
    } finally {
      isReplying.value = false;
    }
  }

  String translateStatus(String status) {
    switch (status) {
      case 'open':
        return 'مفتوحة';
      case 'in_progress':
        return 'قيد المعالجة';
      case 'resolved':
        return 'تم الحل';
      case 'closed':
        return 'مغلقة';
      default:
        return status;
    }
  }

  Color getStatusColor(String status) {
    switch (status) {
      case 'open':
        return Colors.blue;
      case 'in_progress':
        return Colors.orange;
      case 'resolved':
        return Colors.green;
      case 'closed':
        return Colors.red;
      default:
        return Colors.grey;
    }
  }
}
