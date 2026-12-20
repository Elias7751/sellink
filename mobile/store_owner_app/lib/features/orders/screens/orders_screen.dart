import 'dart:async';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import '../controllers/order_controller.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/sellink_ui_effects.dart';
import '../../../routes/app_pages.dart';

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  final OrderController orderController = Get.put(OrderController());
  final ScrollController _scrollController = ScrollController();
  Timer? _searchDebounce;
  String _selectedStatus = 'all';
  String _searchQuery = '';

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    if (_scrollController.position.extentAfter < 300) {
      orderController.loadMoreOrders();
    }
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _scrollController.dispose();
    super.dispose();
  }

  final List<Map<String, String>> _statusFilters = const [
    {'key': 'all', 'label': 'الكل'},
    {'key': 'pending', 'label': 'جديد'},
    {'key': 'preparing', 'label': 'جاري التجهيز'},
    {'key': 'on_the_way', 'label': 'في الطريق'},
    {'key': 'delivered', 'label': 'تم التوصيل'},
    {'key': 'cancelled', 'label': 'ملغي'},
  ];

  @override
  Widget build(BuildContext context) {

    return Scaffold(
      appBar: AppBar(title: const Text('إدارة الطلبات')),
      body: Column(
        children: [
          // شريط البحث + تصفية الحالات
          Container(
            color: Theme.of(context).cardTheme.color ?? AppTheme.surfaceWhite,
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
            child: Column(
              children: [
                TextField(
                  onChanged: (val) {
                    setState(() => _searchQuery = val.trim().toLowerCase());
                    _searchDebounce?.cancel();
                    _searchDebounce = Timer(const Duration(milliseconds: 350), () {
                      orderController.fetchStoreOrders(
                        status: _selectedStatus,
                        search: _searchQuery,
                      );
                    });
                  },
                  decoration: const InputDecoration(
                    hintText: 'ابحث برقم الطلب أو اسم العميل أو هاتفه...',
                    prefixIcon: Icon(Icons.search, color: AppTheme.textMuted),
                    contentPadding: EdgeInsets.symmetric(vertical: 10, horizontal: 14),
                  ),
                ),
                const SizedBox(height: 10),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: _statusFilters.map((filter) {
                      final isSelected = _selectedStatus == filter['key'];
                      return Padding(
                        padding: const EdgeInsets.only(left: 8),
                        child: ChoiceChip(
                          label: Text(
                            filter['label']!,
                            style: TextStyle(
                              fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
                              color: isSelected
                                  ? Colors.white
                                  : (Theme.of(context).brightness == Brightness.dark
                                      ? Colors.white70
                                      : AppTheme.textDark),
                              fontSize: 13,
                            ),
                          ),
                          selected: isSelected,
                          selectedColor: AppTheme.primaryCyan,
                          side: BorderSide(
                            color: isSelected ? AppTheme.primaryCyan : AppTheme.borderSubtle,
                          ),
                          onSelected: (_) {
                            setState(() => _selectedStatus = filter['key']!);
                            orderController.fetchStoreOrders(
                              status: _selectedStatus,
                              search: _searchQuery,
                            );
                          },
                        ),
                      );
                    }).toList(),
                  ),
                ),
              ],
            ),
          ),
          const Divider(height: 1, color: AppTheme.borderSubtle),

          Expanded(
            child: RefreshIndicator(
              onRefresh: () => orderController.fetchStoreOrders(),
              color: AppTheme.primaryCyan,
              child: Obx(() {
                if (orderController.isLoading.value) {
                  return const SellinkListSkeleton();
                }

                final filteredOrders = orderController.storeOrders.where((o) {
                  final s = o['status'];
                  final statusMatch = _selectedStatus == 'all'
                      ? true
                      : (_selectedStatus == 'pending'
                          ? (s == 'pending' || s == 'new')
                          : s == _selectedStatus);
                  if (!statusMatch) return false;
                  if (_searchQuery.isEmpty) return true;
                  final orderNum = (o['orderNumber'] ?? '').toString().toLowerCase();
                  final custName = (o['user']?['fullName'] ?? '').toString().toLowerCase();
                  final custPhone = (o['user']?['phone'] ?? '').toString().toLowerCase();
                  return orderNum.contains(_searchQuery) ||
                      custName.contains(_searchQuery) ||
                      custPhone.contains(_searchQuery);
                }).toList();

                if (filteredOrders.isEmpty) {
                  return SingleChildScrollView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    child: SizedBox(
                      height: 450,
                      child: Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(Icons.receipt_long_outlined, size: 76, color: AppTheme.greyColor.withOpacity(0.6)),
                            const SizedBox(height: 14),
                            const Text(
                              'لا توجد طلبات مطابقة حالياً',
                              style: TextStyle(fontSize: 17, color: AppTheme.textMuted, fontWeight: FontWeight.w600),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }

                return ListView.builder(
                  controller: _scrollController,
                  padding: const EdgeInsets.all(16),
                  physics: const AlwaysScrollableScrollPhysics(),
                  itemCount: filteredOrders.length +
                      (orderController.isLoadingMore.value ? 1 : 0),
                  itemBuilder: (context, index) {
                    if (index >= filteredOrders.length) {
                      return const Padding(
                        padding: EdgeInsets.symmetric(vertical: 16),
                        child: Center(
                          child: SizedBox(
                            width: 24,
                            height: 24,
                            child: CircularProgressIndicator(
                              strokeWidth: 2.5,
                              color: AppTheme.primaryCyan,
                            ),
                          ),
                        ),
                      );
                    }
                    final order = filteredOrders[index];
                    final customer = order['user'];
                    final statusColor = _getStatusColor(order['status']);

                    return SellinkScrollFadeItem(
                      index: index,
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 12),
                        decoration: BoxDecoration(
                          color: AppTheme.surfaceWhite,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: AppTheme.borderSubtle),
                        ),
                        child: InkWell(
                          onTap: () {
                            Get.toNamed(
                              Routes.ORDER_DETAILS,
                              arguments: {'orderId': order['id']},
                            );
                          },
                          borderRadius: BorderRadius.circular(14),
                          child: Padding(
                            padding: const EdgeInsets.all(16.0),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Text(
                                      'طلب #${order['orderNumber']}',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.bold,
                                        fontSize: 15.5,
                                        color: AppTheme.textDark,
                                      ),
                                    ),
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                      decoration: BoxDecoration(
                                        color: statusColor.withOpacity(0.12),
                                        borderRadius: BorderRadius.circular(999),
                                      ),
                                      child: Text(
                                        orderController.translateStatus(order['status']),
                                        style: TextStyle(
                                          color: statusColor,
                                          fontWeight: FontWeight.bold,
                                          fontSize: 12,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                const Divider(height: 22, color: AppTheme.borderSubtle),
                                Row(
                                  children: [
                                    const Icon(Icons.person_outline, color: AppTheme.textMuted, size: 18),
                                    const SizedBox(width: 8),
                                    Text(
                                      customer?['fullName'] ?? 'عميل غير معروف',
                                      style: const TextStyle(fontSize: 14, color: AppTheme.textDark),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 8),
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Row(
                                      children: [
                                        const Icon(Icons.access_time, color: AppTheme.textMuted, size: 17),
                                        const SizedBox(width: 8),
                                        Text(
                                          order['createdAt']?.toString().substring(0, 10) ?? '',
                                          style: const TextStyle(fontSize: 13, color: AppTheme.textMuted),
                                        ),
                                      ],
                                    ),
                                    Text(
                                      '${order['totalAmount']} ريال',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.bold,
                                        fontSize: 15.5,
                                        color: AppTheme.primaryCyan,
                                      ),
                                    ),
                                  ],
                                ),
                                if (order['paymentMethod'] == 'whatsapp_transfer') ...[
                                  const SizedBox(height: 8),
                                  _buildOrderPaymentChip(order),
                                ],
                              ],
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                );
              }),
            ),
          ),
        ],
      ),
    );
  }

  Color _getStatusColor(String? status) {
    switch (status) {
      case 'pending':
      case 'new':
        return const Color(0xFFD97706);
      case 'preparing':
      case 'on_the_way':
        return const Color(0xFF2563EB);
      case 'delivered':
        return AppTheme.primaryCyan;
      case 'cancelled':
        return const Color(0xFFDC2626);
      default:
        return AppTheme.textMuted;
    }
  }

  Widget _buildOrderPaymentChip(Map<dynamic, dynamic> order) {
    final paymentStatus = (order['paymentStatus'] ?? 'unpaid').toString();
    final methodLabel = (order['paymentMethodName']?.toString().trim().isNotEmpty ?? false)
        ? order['paymentMethodName'].toString()
        : 'تحويل إلكتروني';

    final (label, color, icon) = switch (paymentStatus) {
      'verified' => ('$methodLabel • مؤكد ✓', AppTheme.primaryCyan, Icons.verified_outlined),
      'pending_verification' => ('$methodLabel • بانتظار المراجعة', const Color(0xFFD97706), Icons.receipt_long_outlined),
      'rejected' => ('$methodLabel • مرفوض', const Color(0xFFDC2626), Icons.cancel_outlined),
      _ => ('$methodLabel • بدون إيصال', AppTheme.textMuted, Icons.account_balance_wallet_outlined),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 15, color: color),
          const SizedBox(width: 6),
          Text(
            label,
            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: color),
          ),
        ],
      ),
    );
  }
}
