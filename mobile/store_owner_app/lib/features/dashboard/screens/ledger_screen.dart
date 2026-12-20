import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import '../../../core/network/api_client.dart';
import '../../../core/theme/app_theme.dart';
import '../../../routes/app_pages.dart';

class LedgerScreen extends StatefulWidget {
  const LedgerScreen({super.key});

  @override
  State<LedgerScreen> createState() => _LedgerScreenState();
}

class _LedgerScreenState extends State<LedgerScreen> {
  final ApiClient _apiClient = ApiClient();
  bool _isLoading = true;
  Map<String, dynamic> _ledger = {};

  @override
  void initState() {
    super.initState();
    _fetchLedger();
  }

  Future<void> _fetchLedger() async {
    setState(() => _isLoading = true);
    try {
      final res = await _apiClient.get('/stores/my-store/ledger');
      if (res.statusCode == 200) {
        var data = res.data;
        if (data is String) data = jsonDecode(data);
        if (mounted && data['data'] is Map) {
          setState(() {
            _ledger = Map<String, dynamic>.from(data['data']);
          });
        }
      }
    } catch (_) {
      Get.snackbar('خطأ', 'تعذر تحميل السجل المالي حالياً');
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  void _copySummary() {
    final text = StringBuffer()
      ..writeln('كشف الحساب المالي - ${_ledger['storeName'] ?? 'المتجر'}')
      ..writeln('عدد الطلبات المكتملة: ${_ledger['deliveredOrdersCount'] ?? 0}')
      ..writeln('إجمالي المبيعات: ${_ledger['grossSales'] ?? 0} ريال')
      ..writeln('نسبة العمولة: ${_ledger['commissionRate'] ?? 0}%')
      ..writeln('إجمالي العمولة: ${_ledger['totalCommission'] ?? 0} ريال')
      ..writeln('المسدد: ${_ledger['settledCommission'] ?? 0} ريال')
      ..writeln('المتبقي للتسوية: ${_ledger['dueCommission'] ?? 0} ريال')
      ..writeln('صافي أرباح المتجر: ${_ledger['netEarnings'] ?? 0} ريال');

    Clipboard.setData(ClipboardData(text: text.toString()));
    Get.snackbar('تم النسخ', 'تم نسخ ملخص السجل المالي');
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final List<dynamic> recentOrders = _ledger['recentOrders'] is List
        ? _ledger['recentOrders'] as List
        : [];
    final double commissionRate =
        double.tryParse(_ledger['commissionRate']?.toString() ?? '0') ?? 0.0;

    return Scaffold(
      appBar: AppBar(
        title: const Text('السجل المالي والعمولات'),
        actions: [
          if (_ledger.isNotEmpty)
            IconButton(
              icon: const Icon(Icons.copy_outlined),
              tooltip: 'نسخ ملخص الحساب',
              onPressed: _copySummary,
            ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _fetchLedger,
        color: AppTheme.primaryCyan,
        child: _isLoading
            ? const Center(child: CircularProgressIndicator(color: AppTheme.primaryCyan))
            : ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  // بطاقة صافي الأرباح الرئيسية
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      gradient: AppTheme.primaryGradient,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _ledger['storeName']?.toString() ?? 'ملخص المحفظة المالية',
                          style: const TextStyle(color: Colors.white70, fontSize: 13),
                        ),
                        const SizedBox(height: 6),
                        const Text(
                          'صافي أرباحك',
                          style: TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.w600),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          '${_ledger['netEarnings'] ?? 0} ريال',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 28,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'إجمالي المبيعات: ${_ledger['grossSales'] ?? 0} ريال',
                              style: const TextStyle(color: Colors.white, fontSize: 12.5),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: Colors.white.withValues(alpha: 0.2),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                'نسبة المنصة: $commissionRate%',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 12,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),

                  // تفاصيل العمولات
                  Row(
                    children: [
                      Expanded(
                        child: _buildMetricCard(
                          context,
                          title: 'إجمالي العمولة',
                          value: '${_ledger['totalCommission'] ?? 0} ريال',
                          color: isDark ? Colors.white : AppTheme.textDark,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _buildMetricCard(
                          context,
                          title: 'العمولة المسددة',
                          value: '${_ledger['settledCommission'] ?? 0} ريال',
                          color: AppTheme.primaryCyan,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _buildMetricCard(
                          context,
                          title: 'المتبقي للتسوية',
                          value: '${_ledger['dueCommission'] ?? 0} ريال',
                          color: const Color(0xFFD97706),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 22),

                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'الطلبات المكتملة في الكشف',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                      ),
                      Text(
                        '${_ledger['deliveredOrdersCount'] ?? recentOrders.length} طلب',
                        style: const TextStyle(color: AppTheme.textMuted, fontSize: 13),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),

                  if (recentOrders.isEmpty)
                    const Card(
                      child: Padding(
                        padding: EdgeInsets.all(24),
                        child: Center(
                          child: Text(
                            'لا توجد طلبات مكتملة مسجلة في السجل المالي بعد',
                            style: TextStyle(color: AppTheme.textMuted),
                          ),
                        ),
                      ),
                    )
                  else
                    ...recentOrders.map((order) {
                      final total = double.tryParse(order['totalAmount']?.toString() ?? '0') ?? 0;
                      final comm = (total * commissionRate / 100);
                      final dateStr = (order['created_at'] ?? order['createdAt'] ?? '').toString();
                      final shortDate = dateStr.length >= 10 ? dateStr.substring(0, 10) : dateStr;

                      return Card(
                        margin: const EdgeInsets.only(bottom: 10),
                        child: ListTile(
                          onTap: () => Get.toNamed(
                            Routes.ORDER_DETAILS,
                            arguments: {'orderId': order['id']},
                          ),
                          leading: const CircleAvatar(
                            backgroundColor: Color(0x1A059669),
                            child: Icon(Icons.receipt_long, color: AppTheme.primaryCyan),
                          ),
                          title: Text(
                            'طلب #${order['orderNumber']}',
                            style: const TextStyle(fontWeight: FontWeight.bold),
                          ),
                          subtitle: Text(
                            '$shortDate • عمولة: ${comm.toStringAsFixed(2)} ريال',
                            style: const TextStyle(fontSize: 12),
                          ),
                          trailing: Text(
                            '${total.toStringAsFixed(2)} ريال',
                            style: const TextStyle(
                              fontWeight: FontWeight.bold,
                              color: AppTheme.primaryCyan,
                            ),
                          ),
                        ),
                      );
                    }),
                ],
              ),
      ),
    );
  }

  Widget _buildMetricCard(
    BuildContext context, {
    required String title,
    required String value,
    required Color color,
  }) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontSize: 11, color: AppTheme.textMuted)),
            const SizedBox(height: 6),
            Text(
              value,
              style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.bold, color: color),
            ),
          ],
        ),
      ),
    );
  }
}
