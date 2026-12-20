import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'dart:convert';
import 'package:get/get.dart';
import 'package:url_launcher/url_launcher.dart';
import '../controllers/order_controller.dart';
import '../../auth/controllers/auth_controller.dart';
import '../../drivers/controllers/driver_controller.dart';
import '../../../core/network/api_client.dart';

class OrderDetailsScreen extends StatefulWidget {
  const OrderDetailsScreen({super.key});

  @override
  State<OrderDetailsScreen> createState() => _OrderDetailsScreenState();
}

class _OrderDetailsScreenState extends State<OrderDetailsScreen> {
  final OrderController orderController = Get.find<OrderController>();
  final AuthController authController = Get.find<AuthController>();
  late String orderId;

  List<String> _driverPerms() {
    final raw = authController.currentUser['permissions'];
    if (raw is List) return raw.map((e) => e.toString()).toList();
    if (raw is String) {
      try {
        final decoded = jsonDecode(raw);
        if (decoded is List) return decoded.map((e) => e.toString()).toList();
      } catch (_) {}
    }
    return [];
  }

  bool _hasDriverPerm(String perm) {
    if (authController.currentUser['role'] != 'store_driver') return true;
    return _driverPerms().contains(perm);
  }

  @override
  void initState() {
    super.initState();
    final args = Get.arguments as Map<String, dynamic>;
    orderId = args['orderId'];

    WidgetsBinding.instance.addPostFrameCallback((_) {
      orderController.fetchOrderDetails(orderId);
    });
  }

  String _buildInvoiceText(Map<dynamic, dynamic> order, Map<String, dynamic> address) {
    final customer = order['user'];
    final items = order['items'] as List? ?? [];
    final paymentLabel = order['paymentMethod'] == 'whatsapp_transfer'
        ? 'تحويل إلكتروني / محفظة محلية'
        : 'الدفع عند الاستلام';

    final buf = StringBuffer()
      ..writeln('فاتورة طلب #${order['orderNumber']}')
      ..writeln('التاريخ: ${order['createdAt']?.toString().substring(0, 10) ?? ''}')
      ..writeln('العميل: ${customer?['fullName'] ?? 'غير معروف'} (${customer?['phone'] ?? ''})')
      ..writeln('طريقة الدفع: $paymentLabel');

    if (address.isNotEmpty) {
      buf.writeln('العنوان: ${address['city'] ?? ''} - ${address['area'] ?? ''} ${address['details'] ?? ''}');
    }
    if ((order['notes'] ?? '').toString().trim().isNotEmpty) {
      buf.writeln('ملاحظات: ${order['notes']}');
    }
    buf.writeln('--- المنتجات ---');
    for (final item in items) {
      final name = item['product']?['name'] ?? item['productName'] ?? 'منتج';
      final qty = item['quantity'] ?? 1;
      final unitPrice = item['unitPrice'] ?? item['price'] ?? 0;
      buf.writeln('• $name ($qty × $unitPrice ريال)');
    }
    buf.writeln('----------------');
    buf.writeln('التوصيل: ${order['deliveryFee'] ?? 0} ريال');
    if ((double.tryParse(order['discount']?.toString() ?? '0') ?? 0) > 0) {
      buf.writeln('الخصم: -${order['discount']} ريال');
    }
    buf.writeln('الإجمالي النهائي: ${order['totalAmount']} ريال');
    return buf.toString();
  }

  void _showInvoiceSheet(BuildContext context, Map<dynamic, dynamic> order, Map<String, dynamic> address) {
    final invoice = _buildInvoiceText(order, address);
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'ملخص الفاتورة',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Theme.of(context).brightness == Brightness.dark
                      ? const Color(0xFF0F172A)
                      : Colors.grey[100],
                  borderRadius: BorderRadius.circular(12),
                ),
                child: SelectableText(invoice, style: const TextStyle(fontSize: 13, height: 1.5)),
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () {
                        Clipboard.setData(ClipboardData(text: invoice));
                        Navigator.pop(ctx);
                        Get.snackbar('تم النسخ', 'تم نسخ الفاتورة بنجاح');
                      },
                      icon: const Icon(Icons.copy_outlined),
                      label: const Text('نسخ الفاتورة'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: ElevatedButton.icon(
                      onPressed: () async {
                        Navigator.pop(ctx);
                        final phone = (order['user']?['phone'] ?? '').toString().replaceAll(RegExp(r'[^0-9+]'), '');
                        final url = Uri.parse(
                          'https://wa.me/$phone?text=${Uri.encodeComponent(invoice)}',
                        );
                        await launchUrl(url, mode: LaunchMode.externalApplication);
                      },
                      icon: const Icon(Icons.chat_outlined, color: Colors.white),
                      label: const Text('إرسال للعميل'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('تفاصيل الطلب'),
        actions: [
          Obx(() {
            final order = orderController.currentOrder;
            if (order.isEmpty) return const SizedBox.shrink();
            Map<String, dynamic> address = {};
            if (order['deliveryAddress'] is String) {
              try {
                address = jsonDecode(order['deliveryAddress']);
              } catch (_) {}
            } else if (order['deliveryAddress'] is Map) {
              address = Map<String, dynamic>.from(order['deliveryAddress']);
            }
            return IconButton(
              icon: const Icon(Icons.receipt_long_outlined),
              tooltip: 'مشاركة / نسخ الفاتورة',
              onPressed: () => _showInvoiceSheet(context, order, address),
            );
          }),
        ],
      ),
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

        final customer = order['user'];
        final items = order['items'] as List? ?? [];
        final reviews = order['reviews'] as List? ?? [];
        
        Map<String, dynamic> address = {};
        if (order['deliveryAddress'] != null) {
          if (order['deliveryAddress'] is String) {
            try {
              address = jsonDecode(order['deliveryAddress']);
            } catch (_) {}
          } else if (order['deliveryAddress'] is Map) {
            address = Map<String, dynamic>.from(order['deliveryAddress']);
          }
        }

        return SingleChildScrollView(
          padding: const EdgeInsets.all(16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // معلومات الطلب الأساسية
              Card(
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(16.0),
                  child: Column(
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'رقم الطلب',
                            style: TextStyle(color: Colors.grey[600]),
                          ),
                          Text(
                            '#${order['orderNumber']}',
                            style: const TextStyle(fontWeight: FontWeight.bold),
                          ),
                        ],
                      ),
                      const Divider(height: 24),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'تاريخ الطلب',
                            style: TextStyle(color: Colors.grey[600]),
                          ),
                          Text(order['createdAt']?.substring(0, 10) ?? ''),
                        ],
                      ),
                      const Divider(height: 24),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'طريقة الدفع',
                            style: TextStyle(color: Colors.grey[600]),
                          ),
                          Text(
                            order['paymentMethod'] == 'whatsapp_transfer'
                                ? 'تحويل إلكتروني / محفظة'
                                : 'الدفع عند الاستلام',
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                        ],
                      ),
                      if ((order['notes'] ?? '').toString().trim().isNotEmpty) ...[
                        const Divider(height: 24),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'ملاحظات / مرجع: ',
                              style: TextStyle(color: Colors.grey[600]),
                            ),
                            Expanded(
                              child: Text(
                                order['notes'].toString(),
                                style: const TextStyle(fontWeight: FontWeight.w600),
                              ),
                            ),
                          ],
                        ),
                      ],
                      const Divider(height: 24),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'الإجمالي',
                            style: TextStyle(color: Colors.grey[600]),
                          ),
                          Text(
                            '${order['totalAmount']} ريال',
                            style: const TextStyle(
                              color: Color(0xFF059669),
                              fontWeight: FontWeight.bold,
                              fontSize: 18,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),

              // معلومات العميل
              Text(
                'معلومات العميل',
                style: Theme.of(
                  context,
                ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              Card(
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                child: ListTile(
                  leading: const CircleAvatar(child: Icon(Icons.person)),
                  title: Text(customer?['fullName'] ?? 'غير معروف'),
                  subtitle: Text(customer?['phone'] ?? ''),
                  trailing: _hasDriverPerm('orders.call_customer')
                      ? IconButton(
                          icon: const Icon(Icons.chat, color: Color(0xFF059669)),
                          onPressed: () async {
                            final phone = (customer?['phone'] ?? '').toString().replaceAll(RegExp(r'[^0-9+]'), '');
                            if (phone.isEmpty) return;
                            final url = Uri.parse('https://wa.me/$phone');
                            await launchUrl(url, mode: LaunchMode.externalApplication);
                          },
                        )
                      : null,
                ),
              ),
              if (_hasDriverPerm('orders.call_customer')) ...[
                const SizedBox(height: 10),
                // قوالب رسائل واتساب السريعة
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    ('تأكيد الطلب', 'مرحباً ${customer?['fullName'] ?? ''}، تم تأكيد طلبك رقم #${order['orderNumber']} وجاري تجهيزه.'),
                    ('جاري التجهيز', 'مرحباً، طلبك رقم #${order['orderNumber']} قيد التجهيز الآن وسيتم تسليمه قريباً.'),
                    ('خرج للتوصيل', 'مرحباً، طلبك رقم #${order['orderNumber']} خرج الآن مع المندوب للتوصيل.'),
                  ].map((tpl) {
                    return ActionChip(
                      avatar: const Icon(Icons.send, size: 15, color: Color(0xFF059669)),
                      label: Text(tpl.$1, style: const TextStyle(fontSize: 12)),
                      onPressed: () async {
                        final phone = (customer?['phone'] ?? '').toString().replaceAll(RegExp(r'[^0-9+]'), '');
                        if (phone.isEmpty) {
                          Get.snackbar('تنبيه', 'رقم هاتف العميل غير متوفر');
                          return;
                        }
                        final encoded = Uri.encodeComponent(tpl.$2);
                        final url = Uri.parse('https://wa.me/$phone?text=$encoded');
                        await launchUrl(url, mode: LaunchMode.externalApplication);
                      },
                    );
                  }).toList(),
                ),
              ],
              const SizedBox(height: 16),

              // عنوان التوصيل + فتح الخريطة
              Text(
                'عنوان التوصيل',
                style: Theme.of(
                  context,
                ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              Card(
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(16.0),
                  child: Row(
                    children: [
                      const Icon(Icons.location_on, color: Colors.red),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Text(
                          address.isNotEmpty
                              ? '${address['city'] ?? ''} - ${address['area'] ?? ''}${(address['details'] ?? '').toString().isNotEmpty ? '\n${address['details']}' : ''}${address['street'] != null ? '\n${address['street']}' : ''}'
                              : 'لم يتم تحديد عنوان',
                        ),
                      ),
                      if (_hasDriverPerm('orders.view_map') &&
                          ((address['lat'] != null && address['lng'] != null) ||
                              (address['googleMapsLink'] ?? '').toString().isNotEmpty))
                        IconButton(
                          tooltip: 'فتح في خرائط جوجل',
                          icon: const Icon(Icons.map_outlined, color: Color(0xFF059669)),
                          onPressed: () async {
                            final link = (address['googleMapsLink'] ?? '').toString().trim();
                            final url = link.isNotEmpty
                                ? Uri.parse(link)
                                : Uri.parse(
                                    'https://www.google.com/maps/search/?api=1&query=${address['lat']},${address['lng']}',
                                  );
                            await launchUrl(url, mode: LaunchMode.externalApplication);
                          },
                        ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),

              // بيانات المندوب المسند إليه (وإمكانية الإسناد لصاحب المتجر)
              if (authController.currentUser['role'] != 'store_driver' || order['driverName'] != null) ...[
                Card(
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  child: ListTile(
                    leading: const CircleAvatar(
                      backgroundColor: Color(0xFFE6F4F1),
                      child: Icon(Icons.delivery_dining, color: Color(0xFF059669)),
                    ),
                    title: Text(
                      order['driverName'] != null
                          ? 'المندوب: ${order['driverName']}'
                          : 'لم يتم إسناد الطلب لمندوب بعد',
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                    ),
                    subtitle: order['estimatedMinutes'] != null
                        ? Text('الوقت المتوقع للوصول: ${order['estimatedMinutes']} دقيقة')
                        : null,
                    trailing: authController.currentUser['role'] != 'store_driver'
                        ? TextButton(
                            onPressed: () => _showAssignDriverDialog(context, order['id']),
                            child: Text(order['driverName'] != null ? 'تغيير' : 'إسناد لمندوب'),
                          )
                        : null,
                  ),
                ),
                const SizedBox(height: 16),
              ],

              // المنتجات
              Text(
                'المنتجات',
                style: Theme.of(
                  context,
                ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              ListView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: items.length,
                itemBuilder: (context, index) {
                  final item = items[index];
                  final product = item['product'];
                  final variant = item['variant'];
                  return Card(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: ListTile(
                      leading: Container(
                        width: 50,
                        height: 50,
                        color: Colors.grey[200],
                        child: const Icon(Icons.image, color: Colors.grey),
                      ),
                      title: Text(product?['name'] ?? item['productName'] ?? 'منتج'),
                      subtitle: variant != null
                          ? Text(variant['attributeValue'] ?? '')
                          : null,
                      trailing: Text(
                        '${item['quantity']} x ${item['unitPrice'] ?? item['price'] ?? 0} ريال',
                      ),
                    ),
                  );
                },
              ),
              if (reviews.isNotEmpty) ...[
                const SizedBox(height: 24),
                Text(
                  'تقييم العميل للمتجر',
                  style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 8),
                Card(
                  color: Colors.amber[50],
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                    side: BorderSide(color: Colors.amber[200]!),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Row(
                              children: List.generate(5, (index) {
                                final ratingVal = reviews[0]['rating'] ?? 5;
                                return Icon(
                                  index < ratingVal
                                      ? Icons.star_rounded
                                      : Icons.star_border_rounded,
                                  color: Colors.amber[700],
                                  size: 24,
                                );
                              }),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              '(${reviews[0]['rating']}.0)',
                              style: const TextStyle(fontWeight: FontWeight.bold),
                            ),
                          ],
                        ),
                        if (reviews[0]['comment'] != null && reviews[0]['comment'].toString().isNotEmpty) ...[
                          const Divider(height: 24),
                          Text(
                            reviews[0]['comment'],
                            style: const TextStyle(fontSize: 15, height: 1.4),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 24),

              // مراجعة الدفع والإيصال الإلكتروني (لصاحب المتجر)
              if (authController.currentUser['role'] != 'store_driver') ...[
                _buildPaymentVerificationCard(context, order),
                const SizedBox(height: 24),
              ],

              // تغيير حالة الطلب
              Text(
                'تحديث حالة الطلب',
                style: Theme.of(
                  context,
                ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              Card(
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(16.0),
                  child: DropdownButtonFormField<String>(
                    initialValue: order['status'],
                    decoration: const InputDecoration(
                      border: OutlineInputBorder(),
                      contentPadding: EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 8,
                      ),
                    ),
                    items: authController.currentUser['role'] == 'store_driver'
                        ? [
                            if (order['status'] != 'on_the_way' && order['status'] != 'delivered')
                              DropdownMenuItem(value: order['status'], child: Text(orderController.translateStatus(order['status'] ?? ''))),
                            if (_hasDriverPerm('orders.pickup'))
                              const DropdownMenuItem(value: 'on_the_way', child: Text('في الطريق')),
                            if (_hasDriverPerm('orders.deliver'))
                              const DropdownMenuItem(value: 'delivered', child: Text('تم التوصيل')),
                          ]
                        : const [
                            DropdownMenuItem(value: 'pending', child: Text('قيد المراجعة')),
                            DropdownMenuItem(value: 'new', child: Text('قيد المراجعة')),
                            DropdownMenuItem(value: 'preparing', child: Text('جاري التجهيز')),
                            DropdownMenuItem(value: 'on_the_way', child: Text('في الطريق')),
                            DropdownMenuItem(value: 'delivered', child: Text('تم التوصيل')),
                            DropdownMenuItem(value: 'cancelled', child: Text('ملغي')),
                          ],
                    onChanged: (value) {
                      if (value != null && value != order['status']) {
                        if (authController.currentUser['role'] == 'store_driver' &&
                            value == 'delivered' &&
                            _hasDriverPerm('orders.verify_pin')) {
                          _showPinDialog(context, orderId);
                        } else {
                          orderController.updateOrderStatus(orderId, value);
                        }
                      }
                    },
                  ),
                ),
              ),
              const SizedBox(height: 32),
            ],
          ),
        );
      }),
    );
  }

  void _showPinDialog(BuildContext context, String orderId) {
    final pinCtrl = TextEditingController();
    Get.dialog(
      AlertDialog(
        title: const Text('تأكيد تسليم الطلب'),
        content: TextField(
          controller: pinCtrl,
          keyboardType: TextInputType.number,
          maxLength: 6,
          decoration: const InputDecoration(labelText: 'أدخل رمز التسليم (PIN) من العميل'),
        ),
        actions: [
          TextButton(onPressed: () => Get.back(), child: const Text('إلغاء')),
          ElevatedButton(
            onPressed: () {
              final pin = pinCtrl.text.trim();
              if (pin.isEmpty) return;
              Get.back();
              orderController.updateOrderStatus(orderId, 'delivered', deliveryPin: pin);
            },
            style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF059669)),
            child: const Text('تأكيد التسليم'),
          ),
        ],
      ),
    );
  }

  void _showAssignDriverDialog(BuildContext context, String orderId) {
    final DriverController driverController = Get.put(DriverController());
    String? selectedDriverId;
    final etaCtrl = TextEditingController(text: '30');

    Get.dialog(
      StatefulBuilder(
        builder: (context, setState) => AlertDialog(
          title: const Text('إسناد الطلب لمندوب'),
          content: Obx(() {
            if (driverController.isLoading.value) {
              return const SizedBox(
                height: 80,
                child: Center(child: CircularProgressIndicator()),
              );
            }
            if (driverController.drivers.isEmpty) {
              return const Text('لا يوجد مناديب مضافون لمتجرك حالياً. أضف مندوباً من شاشة المناديب أولاً.');
            }
            selectedDriverId ??= driverController.drivers.first['id'];
            return Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DropdownButtonFormField<String>(
                  initialValue: selectedDriverId,
                  decoration: const InputDecoration(labelText: 'اختر المندوب'),
                  items: driverController.drivers.map<DropdownMenuItem<String>>((d) {
                    return DropdownMenuItem<String>(
                      value: d['id'],
                      child: Text('${d['fullName']} (${d['phone']})'),
                    );
                  }).toList(),
                  onChanged: (v) => setState(() => selectedDriverId = v),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: etaCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'الوقت المتوقع للتوصيل (بالدقائق)'),
                ),
              ],
            );
          }),
          actions: [
            TextButton(onPressed: () => Get.back(), child: const Text('إلغاء')),
            ElevatedButton(
              onPressed: () async {
                if (selectedDriverId == null) return;
                final eta = int.tryParse(etaCtrl.text.trim());
                Get.back();
                await orderController.assignDriver(orderId, selectedDriverId!, estimatedMinutes: eta);
              },
              style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF059669)),
              child: const Text('إسناد'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPaymentVerificationCard(BuildContext context, Map<dynamic, dynamic> order) {
    final paymentMethod = (order['paymentMethod'] ?? 'cash_on_delivery').toString();
    final paymentStatus = (order['paymentStatus'] ?? 'unpaid').toString();
    final methodLabel = (order['paymentMethodName']?.toString().trim().isNotEmpty ?? false)
        ? order['paymentMethodName'].toString()
        : (paymentMethod == 'whatsapp_transfer' ? 'تحويل إلكتروني / محفظة محلية' : 'الدفع عند الاستلام');
    final receiptUrl = order['paymentReceiptUrl']?.toString() ?? '';
    final ref = order['paymentReference']?.toString() ?? '';
    final note = order['paymentNote']?.toString() ?? '';

    final (statusLabel, statusColor) = switch (paymentStatus) {
      'verified' => ('مؤكد الدفع ✓', const Color(0xFF059669)),
      'pending_verification' => ('بانتظار التأكيد', const Color(0xFFD97706)),
      'rejected' => ('مرفوض', const Color(0xFFDC2626)),
      _ => (paymentMethod == 'whatsapp_transfer' ? 'لم يُرفق إيصال بعد' : 'الدفع عند الاستلام', const Color(0xFF64748B)),
    };

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'الدفع ومراجعة الإيصال',
          style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 8),
        Card(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        methodLabel,
                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: statusColor.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        statusLabel,
                        style: TextStyle(color: statusColor, fontWeight: FontWeight.bold, fontSize: 12),
                      ),
                    ),
                  ],
                ),
                if (ref.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text('رقم المرجع / الحوالة: $ref', style: const TextStyle(fontSize: 13.5)),
                ],
                if (note.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(
                    'ملاحظة المراجعة: $note',
                    style: TextStyle(fontSize: 12.5, color: statusColor),
                  ),
                ],
                if (receiptUrl.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  GestureDetector(
                    onTap: () => _showReceiptPreview(context, receiptUrl),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: _buildReceiptImage(receiptUrl, height: 180),
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Center(
                    child: Text(
                      'اضغط على الإيصال للتكبير',
                      style: TextStyle(fontSize: 11.5, color: Color(0xFF64748B)),
                    ),
                  ),
                ],
                if (paymentMethod == 'whatsapp_transfer') ...[
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: orderController.isUpdating.value
                              ? null
                              : () => _showRejectReceiptDialog(context, order['id'].toString()),
                          icon: const Icon(Icons.close, color: Color(0xFFDC2626), size: 18),
                          label: const Text('رفض الإيصال', style: TextStyle(color: Color(0xFFDC2626))),
                          style: OutlinedButton.styleFrom(
                            side: const BorderSide(color: Color(0xFFDC2626)),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: ElevatedButton.icon(
                          onPressed: orderController.isUpdating.value || paymentStatus == 'verified'
                              ? null
                              : () => orderController.verifyPayment(order['id'].toString(), 'verified'),
                          icon: const Icon(Icons.check_circle_outline, size: 18),
                          label: Text(paymentStatus == 'verified' ? 'تم التأكيد' : 'تأكيد استلام الحوالة'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF059669),
                            foregroundColor: Colors.white,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildReceiptImage(String rawUrl, {double? height}) {
    final trimmed = rawUrl.trim();
    if (trimmed.startsWith('data:image') && trimmed.contains(',')) {
      try {
        final bytes = base64Decode(trimmed.split(',')[1]);
        return Image.memory(bytes, width: double.infinity, height: height, fit: BoxFit.cover);
      } catch (_) {}
    }
    final resolved = ApiClient.resolveMediaUrl(trimmed);
    return CachedNetworkImage(
      imageUrl: resolved,
      width: double.infinity,
      height: height,
      fit: BoxFit.cover,
      placeholder: (_, _) => Container(
        height: height ?? 160,
        color: Colors.grey[200],
        child: const Center(child: CircularProgressIndicator()),
      ),
      errorWidget: (_, _, _) => Container(
        height: height ?? 160,
        color: Colors.grey[200],
        child: const Center(child: Icon(Icons.broken_image_outlined)),
      ),
    );
  }

  void _showReceiptPreview(BuildContext context, String rawUrl) {
    showDialog(
      context: context,
      builder: (ctx) => Dialog(
        backgroundColor: Colors.black,
        insetPadding: const EdgeInsets.all(16),
        child: Stack(
          children: [
            InteractiveViewer(
              child: Center(
                child: rawUrl.trim().startsWith('data:image') && rawUrl.contains(',')
                    ? Image.memory(base64Decode(rawUrl.trim().split(',')[1]), fit: BoxFit.contain)
                    : CachedNetworkImage(
                        imageUrl: ApiClient.resolveMediaUrl(rawUrl),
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

  void _showRejectReceiptDialog(BuildContext context, String orderId) {
    final noteCtrl = TextEditingController();
    Get.dialog(
      AlertDialog(
        title: const Text('رفض إيصال الدفع'),
        content: TextField(
          controller: noteCtrl,
          maxLines: 2,
          decoration: const InputDecoration(
            labelText: 'سبب الرفض (مثال: الصورة غير واضحة / المبلغ ناقص)',
            border: OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Get.back(), child: const Text('إلغاء')),
          ElevatedButton(
            onPressed: () async {
              Get.back();
              await orderController.verifyPayment(
                orderId,
                'rejected',
                paymentNote: noteCtrl.text.trim(),
              );
            },
            style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFFDC2626)),
            child: const Text('تأكيد الرفض'),
          ),
        ],
      ),
    );
  }
}
