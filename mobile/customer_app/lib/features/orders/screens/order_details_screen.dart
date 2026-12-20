import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:url_launcher/url_launcher.dart';
import '../controllers/order_controller.dart';
import '../../../core/network/api_client.dart';
import '../../../core/utils/receipt_upload_helper.dart';
import '../../../core/widgets/category_image.dart';
import '../../../core/widgets/sellink_feedback.dart';

class OrderDetailsScreen extends StatefulWidget {
  const OrderDetailsScreen({super.key});

  @override
  State<OrderDetailsScreen> createState() => _OrderDetailsScreenState();
}

class _OrderDetailsScreenState extends State<OrderDetailsScreen> {
  final OrderController orderController = Get.find<OrderController>();
  late String orderId;

  @override
  void initState() {
    super.initState();
    final args = Get.arguments as Map<String, dynamic>?;
    orderId = args?['orderId'] ?? '';

    if (orderId.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        orderController.fetchOrderDetails(orderId);
      });
    }
  }

  Future<void> _contactStoreWhatsApp(Map<dynamic, dynamic> order) async {
    final store = order['store'] is Map ? order['store'] as Map : {};
    final whatsapp = (store['whatsappNumber'] ?? '').toString().replaceAll(RegExp(r'\D'), '');
    if (whatsapp.isEmpty) {
      Get.snackbar('تنبيه', 'رقم واتساب المتجر غير متوفر');
      return;
    }
    final intlPhone = whatsapp.startsWith('967') ? whatsapp : '967$whatsapp';
    final msg = Uri.encodeComponent(
      'مرحباً، أستفسر عن طلبي رقم #${order['orderNumber']} في منصة Sellink.',
    );
    final url = Uri.parse('https://wa.me/$intlPhone?text=$msg');
    try {
      await launchUrl(url, mode: LaunchMode.externalApplication);
    } catch (_) {
      Get.snackbar('تنبيه', 'تعذر فتح تطبيق واتساب');
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final summaryBg = isDark ? const Color(0xFF1E293B) : Colors.grey[100]!;

    return Scaffold(
      appBar: AppBar(title: const Text('تفاصيل الطلب'), centerTitle: true),
      body: Obx(() {
        if (orderController.isLoading.value) {
          return const Center(
            child: CircularProgressIndicator(color: Color(0xFF059669)),
          );
        }

        final order = orderController.currentOrder;
        if (order.isEmpty) {
          return const Center(child: Text('لم يتم العثور على الطلب'));
        }

        final items = order['items'] is List ? order['items'] as List : [];
        final status = (order['status'] ?? 'pending').toString();
        List statusHistory = [];
        if (order['statusHistory'] != null) {
          if (order['statusHistory'] is String) {
            try {
              statusHistory = jsonDecode(order['statusHistory']);
            } catch (_) {}
          } else if (order['statusHistory'] is List) {
            statusHistory = order['statusHistory'];
          }
        }

        return SingleChildScrollView(
          padding: const EdgeInsets.all(16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // رأس الطلب
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: cardBg,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: isDark ? const Color(0xFF334155) : const Color(0xFFE2E8F0),
                  ),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('رقم الطلب', style: TextStyle(color: Colors.grey[500])),
                        Text(
                          '#${order['orderNumber']}',
                          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                        ),
                      ],
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: _getStatusColor(status).withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        orderController.translateStatus(status),
                        style: TextStyle(
                          color: _getStatusColor(status),
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),

              // بيانات المندوب ورمز تأكيد التسليم (PIN)
              if (order['deliveryPin'] != null || order['driverName'] != null)
                Container(
                  width: double.infinity,
                  margin: const EdgeInsets.only(bottom: 20),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFF059669).withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFF059669).withValues(alpha: 0.3)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (order['deliveryPin'] != null &&
                          status != 'delivered' &&
                          status != 'cancelled')
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text(
                              'رمز تأكيد التسليم (PIN)',
                              style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                              decoration: BoxDecoration(
                                color: const Color(0xFF059669),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Text(
                                '${order['deliveryPin']}',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 16,
                                  letterSpacing: 2,
                                ),
                              ),
                            ),
                          ],
                        ),
                      if (order['driverName'] != null) ...[
                        if (order['deliveryPin'] != null &&
                            status != 'delivered' &&
                            status != 'cancelled')
                          const SizedBox(height: 10),
                        Text(
                          'مندوب التوصيل: ${order['driverName']} (${order['driverPhone'] ?? ''})',
                          style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                        ),
                        if (order['estimatedMinutes'] != null)
                          Text(
                            'الوقت المتوقع للوصول: ${order['estimatedMinutes']} دقيقة',
                            style: TextStyle(color: Colors.grey[500], fontSize: 12.5),
                          ),
                      ],
                    ],
                  ),
                ),

              // تتبع الطلب
              const Text(
                'تتبع الطلب',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 14),
              if (status == 'cancelled')
                Container(
                  width: double.infinity,
                  margin: const EdgeInsets.only(bottom: 16),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.red.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Colors.red.withValues(alpha: 0.35)),
                  ),
                  child: const Row(
                    children: [
                      Icon(Icons.cancel_outlined, color: Colors.red),
                      SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          'تم إلغاء هذا الطلب. يمكنك إعادة الطلب من المتجر بضغطة زر بالأسفل.',
                          style: TextStyle(color: Colors.red, fontWeight: FontWeight.w600),
                        ),
                      ),
                    ],
                  ),
                )
              else ...[
                _buildTrackingStep(
                  context,
                  title: 'تم استلام الطلب',
                  date: _getDateForStatus(statusHistory, 'pending') ??
                      order['createdAt']?.toString().substring(0, 10) ??
                      '',
                  isCompleted: true,
                  isLast: false,
                ),
                _buildTrackingStep(
                  context,
                  title: 'جاري التجهيز',
                  date: _getDateForStatus(statusHistory, 'preparing') ?? 'قريباً',
                  isCompleted: _isStatusReached(status, 'preparing'),
                  isLast: false,
                ),
                _buildTrackingStep(
                  context,
                  title: 'في الطريق إليك',
                  date: _getDateForStatus(statusHistory, 'on_the_way') ?? 'قريباً',
                  isCompleted: _isStatusReached(status, 'on_the_way'),
                  isLast: false,
                ),
                _buildTrackingStep(
                  context,
                  title: 'تم التوصيل',
                  date: _getDateForStatus(statusHistory, 'delivered') ?? 'قريباً',
                  isCompleted: _isStatusReached(status, 'delivered'),
                  isLast: true,
                ),
              ],

              const SizedBox(height: 20),

              // المنتجات
              const Text(
                'المنتجات',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 12),
              ListView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: items.length,
                itemBuilder: (context, index) {
                  final item = items[index];
                  return Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: cardBg,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: isDark ? const Color(0xFF334155) : Colors.grey[200]!,
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 56,
                          height: 56,
                          decoration: BoxDecoration(
                            color: isDark ? const Color(0xFF0F172A) : Colors.grey[200],
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Icon(Icons.shopping_bag_outlined, color: Color(0xFF059669)),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                item['productName'] ?? 'منتج',
                                style: const TextStyle(fontWeight: FontWeight.bold),
                              ),
                              Text(
                                'الكمية: ${item['quantity']}',
                                style: TextStyle(color: Colors.grey[500]),
                              ),
                            ],
                          ),
                        ),
                        Text(
                          '${item['totalPrice']} ريال',
                          style: TextStyle(
                            fontWeight: FontWeight.bold,
                            color: Theme.of(context).primaryColor,
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),

              const SizedBox(height: 20),

              // ملخص الفاتورة
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: summaryBg,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Column(
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('المجموع الفرعي'),
                        Text(
                          '${order['subTotal']} ريال',
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('رسوم التوصيل'),
                        Text(
                          '${order['deliveryFee']} ريال',
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                      ],
                    ),
                    const Divider(height: 24),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'الإجمالي',
                          style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                        ),
                        Text(
                          '${order['totalAmount']} ريال',
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.bold,
                            color: Theme.of(context).primaryColor,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),

              // قسم حالة الدفع وإيصال التحويل
              _buildPaymentSection(context, order, cardBg, isDark),
              const SizedBox(height: 16),

              // أزرار سريعة: إعادة الطلب + واتساب المتجر + التقييم
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => orderController.reorder(order),
                      icon: const Icon(Icons.replay),
                      label: const Text('إعادة الطلب'),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: const Color(0xFF059669),
                        side: const BorderSide(color: Color(0xFF059669)),
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: ElevatedButton.icon(
                      onPressed: () => _contactStoreWhatsApp(order),
                      icon: const Icon(Icons.chat_outlined, color: Colors.white),
                      label: const Text('واتساب المتجر'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF059669),
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                    ),
                  ),
                ],
              ),
              if (status == 'delivered') ...[
                const SizedBox(height: 12),
                ElevatedButton.icon(
                  onPressed: () => _showRatingDialog(context, order),
                  icon: const Icon(Icons.star_rate_rounded, color: Colors.white),
                  label: const Text(
                    'تقييم المتجر والخدمة',
                    style: TextStyle(fontWeight: FontWeight.bold),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.amber[700],
                    foregroundColor: Colors.white,
                    minimumSize: const Size(double.infinity, 50),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ],
            ],
          ),
        );
      }),
    );
  }

  void _showRatingDialog(BuildContext context, Map<dynamic, dynamic> order) {
    double selectedRating = 5.0;
    final TextEditingController commentController = TextEditingController();
    bool isSubmitting = false;

    showDialog(
      context: context,
      builder: (dialogContext) {
        return StatefulBuilder(
          builder: (ctx, setState) {
            return AlertDialog(
              title: const Text(
                'تقييم المتجر والخدمة',
                style: TextStyle(fontWeight: FontWeight.bold),
                textAlign: TextAlign.center,
              ),
              content: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    'كيف كانت تجربتك مع متجر ${order['store']?['nameAr'] ?? ''}؟',
                    style: const TextStyle(fontSize: 14),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: List.generate(5, (index) {
                      final starValue = index + 1.0;
                      return IconButton(
                        icon: Icon(
                          starValue <= selectedRating
                              ? Icons.star_rounded
                              : Icons.star_border_rounded,
                          color: Colors.amber,
                          size: 36,
                        ),
                        onPressed: () {
                          setState(() {
                            selectedRating = starValue;
                          });
                        },
                      );
                    }),
                  ),
                  const SizedBox(height: 16),
                  TextField(
                    controller: commentController,
                    maxLines: 3,
                    decoration: InputDecoration(
                      hintText: 'اكتب تعليقك هنا (اختياري)...',
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                ],
              ),
              actions: [
                TextButton(
                  onPressed: isSubmitting ? null : () => Navigator.pop(dialogContext),
                  child: const Text('إلغاء', style: TextStyle(color: Colors.grey)),
                ),
                ElevatedButton(
                  onPressed: isSubmitting
                      ? null
                      : () async {
                          setState(() => isSubmitting = true);

                          try {
                            final ApiClient apiClient = ApiClient();
                            final response = await apiClient.post(
                              '/reviews',
                              data: {
                                'orderId': order['id'],
                                'targetType': 'store',
                                'targetId': order['storeId'],
                                'rating': selectedRating,
                                'comment': commentController.text,
                              },
                            );

                            if (response.statusCode == 201) {
                              if (dialogContext.mounted) {
                                Navigator.pop(dialogContext);
                              }
                              await SellinkFeedback.successPopup(
                                title: 'شكراً لتقييمك!',
                                message: 'تم حفظ تقييمك بنجاح وسيساعد المتجر على تقديم خدمة أفضل.',
                                badgeText: 'تقييم مضاف',
                                autoCloseAfter: const Duration(seconds: 3),
                              );
                            }
                          } catch (e) {
                            String errorMsg = 'حدث خطأ أثناء إرسال التقييم';
                            if (e is DioException && e.response != null) {
                              errorMsg = e.response?.data['message'] ?? errorMsg;
                            }
                            SellinkFeedback.toastError('خطأ', errorMsg);
                          } finally {
                            setState(() => isSubmitting = false);
                          }
                        },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Theme.of(context).primaryColor,
                    foregroundColor: Colors.white,
                  ),
                  child: isSubmitting
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                        )
                      : const Text('إرسال', style: TextStyle(fontWeight: FontWeight.bold)),
                ),
              ],
            );
          },
        );
      },
    );
  }

  bool _isStatusReached(String currentStatus, String targetStatus) {
    const statusOrder = ['pending', 'accepted', 'preparing', 'on_the_way', 'delivered'];
    final currentIndex = statusOrder.indexOf(currentStatus);
    final targetIndex = statusOrder.indexOf(targetStatus);

    if (currentIndex == -1 || targetIndex == -1) return false;
    return currentIndex >= targetIndex;
  }

  String? _getDateForStatus(List statusHistory, String status) {
    for (var history in statusHistory) {
      if (history['status'] == status) {
        return history['date']?.toString().substring(0, 10);
      }
    }
    return null;
  }

  Color _getStatusColor(String status) {
    switch (status) {
      case 'pending':
      case 'new':
        return Colors.orange;
      case 'accepted':
      case 'preparing':
        return Colors.blue;
      case 'on_the_way':
        return Colors.purple;
      case 'delivered':
        return Colors.green;
      case 'cancelled':
        return Colors.red;
      default:
        return Colors.grey;
    }
  }

  Widget _buildTrackingStep(
    BuildContext context, {
    required String title,
    required String date,
    required bool isCompleted,
    required bool isLast,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Column(
          children: [
            Container(
              width: 24,
              height: 24,
              decoration: BoxDecoration(
                color: isCompleted ? Theme.of(context).primaryColor : Colors.grey[400],
                shape: BoxShape.circle,
              ),
              child: isCompleted
                  ? const Icon(Icons.check, size: 16, color: Colors.white)
                  : null,
            ),
            if (!isLast)
              Container(
                width: 2,
                height: 40,
                color: isCompleted ? Theme.of(context).primaryColor : Colors.grey[400],
              ),
          ],
        ),
        const SizedBox(width: 16),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: TextStyle(
                  fontWeight: isCompleted ? FontWeight.bold : FontWeight.normal,
                  color: isCompleted
                      ? (isDark ? Colors.white : Colors.black)
                      : Colors.grey,
                ),
              ),
              Text(
                date,
                style: TextStyle(fontSize: 12, color: Colors.grey[500]),
              ),
              if (!isLast) const SizedBox(height: 20),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildPaymentSection(
    BuildContext context,
    Map<dynamic, dynamic> order,
    Color cardBg,
    bool isDark,
  ) {
    final paymentMethod = (order['paymentMethod'] ?? 'cash_on_delivery').toString();
    final paymentStatus = (order['paymentStatus'] ?? 'unpaid').toString();
    final methodLabel = (order['paymentMethodName']?.toString().trim().isNotEmpty ?? false)
        ? order['paymentMethodName'].toString()
        : (paymentMethod == 'whatsapp_transfer' ? 'تحويل إلكتروني / محفظة' : 'الدفع عند الاستلام');
    final receiptUrl = order['paymentReceiptUrl']?.toString() ?? '';
    final ref = order['paymentReference']?.toString() ?? '';
    final note = order['paymentNote']?.toString() ?? '';

    final (statusLabel, statusColor) = switch (paymentStatus) {
      'verified' => ('تم تأكيد الدفع', const Color(0xFF059669)),
      'pending_verification' => ('بانتظار مراجعة الإيصال', const Color(0xFFD97706)),
      'rejected' => ('الإيصال مرفوض', const Color(0xFFDC2626)),
      _ => (paymentMethod == 'whatsapp_transfer' ? 'بانتظار إرفاق الإيصال' : 'الدفع عند الاستلام', const Color(0xFF64748B)),
    };

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isDark ? const Color(0xFF334155) : const Color(0xFFE2E8F0),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'حالة الدفع والإيصال',
                style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.bold),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: statusColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  statusLabel,
                  style: TextStyle(
                    color: statusColor,
                    fontWeight: FontWeight.bold,
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text('الوسيلة: $methodLabel', style: const TextStyle(fontSize: 13.5)),
          if (ref.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text('رقم الحوالة / المرجع: $ref', style: const TextStyle(fontSize: 13.5)),
          ],
          if (note.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              'ملاحظة المراجعة: $note',
              style: TextStyle(fontSize: 12.5, color: statusColor, fontWeight: FontWeight.w600),
            ),
          ],
          if (receiptUrl.isNotEmpty) ...[
            const SizedBox(height: 10),
            GestureDetector(
              onTap: () => _showReceiptPreview(context, receiptUrl),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: CategoryImage(
                  imageUrl: receiptUrl,
                  width: double.infinity,
                  height: 160,
                  borderRadius: 10,
                  fallbackIconSize: 36,
                ),
              ),
            ),
          ],
          if (paymentMethod == 'whatsapp_transfer' &&
              paymentStatus != 'verified' &&
              order['status'] != 'cancelled') ...[
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: () => _showUploadReceiptDialog(context, order['id'].toString(), ref),
                icon: const Icon(Icons.upload_file_outlined),
                label: Text(receiptUrl.isEmpty ? 'إرفاق إيصال الدفع' : 'تحديث / إعادة إرفاق الإيصال'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: const Color(0xFF059669),
                  side: const BorderSide(color: Color(0xFF059669)),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  void _showReceiptPreview(BuildContext context, String url) {
    showDialog(
      context: context,
      builder: (ctx) => Dialog(
        backgroundColor: Colors.black,
        insetPadding: const EdgeInsets.all(16),
        child: Stack(
          children: [
            InteractiveViewer(
              child: Center(
                child: Image(
                  image: resolveSellinkImageProvider(url),
                  fit: BoxFit.contain,
                ),
              ),
            ),
            Positioned(
              top: 8,
              left: 8,
              child: IconButton(
                onPressed: () => Navigator.pop(ctx),
                icon: const Icon(Icons.close, color: Colors.white),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showUploadReceiptDialog(BuildContext context, String orderId, String currentRef) {
    final refCtrl = TextEditingController(text: currentRef);
    Uint8List? pickedBytes;
    bool uploading = false;

    showDialog(
      context: context,
      builder: (dialogCtx) => StatefulBuilder(
        builder: (ctx, setState) => AlertDialog(
          title: const Text('إرفاق إيصال التحويل'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: refCtrl,
                decoration: const InputDecoration(
                  labelText: 'رقم الحوالة / المرجع',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              InkWell(
                onTap: uploading
                    ? null
                    : () async {
                        final bytes = await pickReceiptImageBytes();
                        if (bytes != null) {
                          setState(() => pickedBytes = bytes);
                        }
                      },
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: const Color(0xFF059669)),
                  ),
                  child: pickedBytes != null
                      ? ClipRRect(
                          borderRadius: BorderRadius.circular(8),
                          child: Image.memory(pickedBytes!, height: 120, fit: BoxFit.cover),
                        )
                      : const Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(Icons.add_photo_alternate_outlined, color: Color(0xFF059669)),
                            SizedBox(width: 8),
                            Text('اختر صورة الإيصال'),
                          ],
                        ),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: uploading ? null : () => Navigator.pop(dialogCtx),
              child: const Text('إلغاء'),
            ),
            ElevatedButton(
              onPressed: uploading
                  ? null
                  : () async {
                      final refText = refCtrl.text.trim();
                      if (pickedBytes == null && refText.isEmpty) {
                        SellinkFeedback.toastWarning('تنبيه', 'اختر صورة الإيصال أو أدخل رقم الحوالة');
                        return;
                      }
                      setState(() => uploading = true);
                      String? url;
                      if (pickedBytes != null) {
                        url = await uploadReceiptBytes(ApiClient(), pickedBytes!);
                      }
                      final ok = await orderController.submitPaymentReceipt(
                        orderId,
                        receiptUrl: url,
                        reference: refText,
                      );
                      if (dialogCtx.mounted) {
                        Navigator.pop(dialogCtx);
                      }
                      if (ok) {
                        orderController.fetchOrderDetails(orderId);
                      }
                    },
              style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF059669)),
              child: uploading
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                    )
                  : const Text('إرسال'),
            ),
          ],
        ),
      ),
    );
  }
}
