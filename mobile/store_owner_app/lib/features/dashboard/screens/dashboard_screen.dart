import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:fl_chart/fl_chart.dart';
import '../controllers/dashboard_controller.dart';
import '../../auth/controllers/auth_controller.dart';
import '../../main/controllers/main_controller.dart';
import '../../notifications/controllers/notification_controller.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/sellink_ui_effects.dart';
import '../../../routes/app_pages.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final DashboardController dashboardController = Get.put(DashboardController());
    final AuthController authController = Get.find<AuthController>();
    final NotificationController notificationController = Get.put(NotificationController());

    return Scaffold(
      appBar: AppBar(
        title: Text(
          'لوحة التحكم',
          style: GoogleFonts.ibmPlexSansArabic(fontWeight: FontWeight.bold),
        ),
        centerTitle: true,
        actions: [
          IconButton(
            icon: const Icon(Icons.delivery_dining_outlined),
            tooltip: 'مناديب التوصيل',
            onPressed: () => Get.toNamed(Routes.DRIVERS),
          ),
          IconButton(
            icon: const Icon(Icons.confirmation_number_outlined),
            tooltip: 'كوبونات الخصم',
            onPressed: () => Get.toNamed(Routes.COUPONS),
          ),
          Obx(() {
            final count = notificationController.unreadCount.value;
            return Stack(
              alignment: Alignment.center,
              children: [
                IconButton(
                  icon: const Icon(Icons.notifications_outlined),
                  onPressed: () => Get.toNamed(Routes.NOTIFICATIONS),
                ),
                if (count > 0)
                  Positioned(
                    right: 8,
                    top: 8,
                    child: Container(
                      padding: const EdgeInsets.all(3),
                      decoration: const BoxDecoration(
                        color: Color(0xFFDC2626),
                        shape: BoxShape.circle,
                      ),
                      constraints: const BoxConstraints(
                        minWidth: 16,
                        minHeight: 16,
                      ),
                      child: Text(
                        '$count',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 9,
                          fontWeight: FontWeight.bold,
                        ),
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ),
              ],
            );
          }),
        ],
      ),
      body: Obx(() {
        if (dashboardController.isLoading.value) {
          return const SellinkLoader(label: 'جاري تحميل لوحة التحكم...');
        }

        final summary = dashboardController.summary;
        final recentOrders = dashboardController.recentOrders;
        final List<dynamic> dailySales = summary['dailySales'] ?? [];

        final List<FlSpot> spots = [];
        final List<String> dates = [];
        double maxAmount = 100.0;

        for (int i = 0; i < dailySales.length; i++) {
          final sale = dailySales[i];
          final double amount = double.tryParse(sale['amount']?.toString() ?? '0') ?? 0.0;
          spots.add(FlSpot(i.toDouble(), amount));
          if (amount > maxAmount) {
            maxAmount = amount;
          }

          final String rawDate = sale['date'] ?? '';
          if (rawDate.length >= 10) {
            dates.add('${rawDate.substring(8, 10)}/${rawDate.substring(5, 7)}');
          } else {
            dates.add(rawDate);
          }
        }

        return RefreshIndicator(
          onRefresh: dashboardController.fetchDashboardData,
          color: AppTheme.primaryCyan,
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SellinkOfflineBanner(onRetry: dashboardController.fetchDashboardData),
                // بطاقة ترحيبية مختصرة + مفتاح الإغلاق المؤقت
                _AnimatedSlideFade(
                  delayMs: 0,
                  child: Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(18),
                    margin: const EdgeInsets.only(bottom: 14),
                    decoration: BoxDecoration(
                      color: AppTheme.primaryDark,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Column(
                      children: [
                        Row(
                          children: [
                            Container(
                              width: 44,
                              height: 44,
                              decoration: BoxDecoration(
                                color: AppTheme.primaryCyan.withValues(alpha: 0.2),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: const Icon(Icons.storefront_rounded, color: AppTheme.primaryGreen, size: 24),
                            ),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'مرحباً، ${authController.currentUser['fullName'] ?? 'شريكنا العزيز'}',
                                    style: GoogleFonts.ibmPlexSansArabic(
                                      color: Colors.white,
                                      fontSize: 16,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    'تابع مبيعات متجرك وطلبات العملاء لحظياً',
                                    style: GoogleFonts.ibmPlexSansArabic(
                                      color: const Color(0xFF94A3B8),
                                      fontSize: 12.5,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.06),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Obx(() {
                            final isClosed = authController.currentStore['isTemporarilyClosed'] == true;
                            return Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Row(
                                  children: [
                                    Icon(
                                      isClosed ? Icons.pause_circle_filled : Icons.check_circle,
                                      color: isClosed ? const Color(0xFFF59E0B) : AppTheme.primaryGreen,
                                      size: 18,
                                    ),
                                    const SizedBox(width: 8),
                                    Text(
                                      isClosed ? 'المتجر مغلق مؤقتاً' : 'المتجر مفتوح لاستقبال الطلبات',
                                      style: GoogleFonts.ibmPlexSansArabic(
                                        color: Colors.white,
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ],
                                ),
                                Switch(
                                  value: !isClosed,
                                  activeTrackColor: AppTheme.primaryCyan,
                                  onChanged: dashboardController.isTogglingAvailability.value
                                      ? null
                                      : (open) => dashboardController.toggleTempClose(!open),
                                ),
                              ],
                            );
                          }),
                        ),
                      ],
                    ),
                  ),
                ),

                // تنبيه الطلبات المنتظرة
                Obx(() {
                  final pendingCount = dashboardController.pendingOrdersCount.value;
                  if (pendingCount <= 0) return const SizedBox.shrink();
                  return GestureDetector(
                    onTap: () {
                      try {
                        Get.find<MainController>().changePage(2);
                      } catch (_) {}
                    },
                    child: Container(
                      width: double.infinity,
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: AppTheme.primaryCyan.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: AppTheme.primaryCyan),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.notifications_active_outlined, color: AppTheme.primaryCyan),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              'لديك $pendingCount طلب بانتظار القبول — راجعها الآن لتجنب التأخير',
                              style: GoogleFonts.ibmPlexSansArabic(
                                color: AppTheme.primaryDark,
                                fontSize: 13,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          const Icon(Icons.arrow_forward_ios, size: 14, color: AppTheme.primaryCyan),
                        ],
                      ),
                    ),
                  );
                }),

                // تنبيه نفاد المخزون
                Obx(() {
                  final lowCount = dashboardController.lowStockCount.value;
                  if (lowCount <= 0) return const SizedBox.shrink();
                  return GestureDetector(
                    onTap: () {
                      try {
                        Get.find<MainController>().changePage(1);
                      } catch (_) {}
                    },
                    child: Container(
                      width: double.infinity,
                      margin: const EdgeInsets.only(bottom: 14),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFEF3C7),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: const Color(0xFFF59E0B)),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.inventory_2_outlined, color: Color(0xFFB45309)),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              'تنبيه المخزون: يوجد $lowCount منتج قارب على النفاد (≤ 5 قطع)',
                              style: GoogleFonts.ibmPlexSansArabic(
                                color: const Color(0xFF92400E),
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                          const Icon(Icons.arrow_forward_ios, size: 14, color: Color(0xFFB45309)),
                        ],
                      ),
                    ),
                  );
                }),

                // بطاقة السجل المالي والعمولة
                Obx(() {
                  final ledger = dashboardController.ledger;
                  if (ledger.isEmpty) return const SizedBox.shrink();
                  return InkWell(
                    onTap: () => Get.toNamed(Routes.LEDGER),
                    borderRadius: BorderRadius.circular(14),
                    child: Container(
                      width: double.infinity,
                      margin: const EdgeInsets.only(bottom: 18),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: Theme.of(context).cardTheme.color ?? AppTheme.surfaceWhite,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: Theme.of(context).brightness == Brightness.dark
                              ? const Color(0xFF334155)
                              : AppTheme.borderSubtle,
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Row(
                                children: [
                                  Text(
                                    'السجل المالي والعمولات',
                                    style: TextStyle(
                                      fontSize: 14.5,
                                      fontWeight: FontWeight.bold,
                                      color: Theme.of(context).brightness == Brightness.dark
                                          ? Colors.white
                                          : AppTheme.textDark,
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  const Icon(Icons.arrow_forward_ios, size: 13, color: AppTheme.primaryCyan),
                                ],
                              ),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: AppTheme.primaryCyan.withValues(alpha: 0.1),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Text(
                                'عمولة المنصة: ${ledger['commissionRate'] ?? 0}%',
                                style: GoogleFonts.ibmPlexSansArabic(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                  color: AppTheme.primaryCyan,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text('صافي أرباحك', style: TextStyle(fontSize: 11.5, color: AppTheme.textMuted)),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${ledger['netEarnings'] ?? 0} ريال',
                                    style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: AppTheme.primaryCyan),
                                  ),
                                ],
                              ),
                            ),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text('إجمالي العمولة', style: TextStyle(fontSize: 11.5, color: AppTheme.textMuted)),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${ledger['totalCommission'] ?? 0} ريال',
                                    style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: AppTheme.textDark),
                                  ),
                                ],
                              ),
                            ),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text('المستحق للتسوية', style: TextStyle(fontSize: 11.5, color: AppTheme.textMuted)),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${ledger['dueCommission'] ?? 0} ريال',
                                    style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Color(0xFFD97706)),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              }),

                Text(
                  'ملخص الأداء',
                  style: GoogleFonts.ibmPlexSansArabic(
                    fontSize: 17,
                    fontWeight: FontWeight.bold,
                    color: AppTheme.textDark,
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: _AnimatedSlideFade(
                        delayMs: 60,
                        child: _buildStatCard(
                          'إجمالي المبيعات',
                          '${summary['totalSales'] ?? 0} ريال',
                          Icons.payments_outlined,
                          AppTheme.primaryCyan,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _AnimatedSlideFade(
                        delayMs: 120,
                        child: _buildStatCard(
                          'الطلبات المكتملة',
                          '${summary['totalOrders'] ?? 0}',
                          Icons.check_circle_outline,
                          const Color(0xFF2563EB),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: _AnimatedSlideFade(
                        delayMs: 180,
                        child: _buildStatCard(
                          'إجمالي العملاء',
                          '${summary['uniqueCustomers'] ?? 0}',
                          Icons.people_outline,
                          const Color(0xFFD97706),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _AnimatedSlideFade(
                        delayMs: 240,
                        child: _buildStatCard(
                          'إجمالي المنتجات',
                          '${summary['totalProducts'] ?? 0}',
                          Icons.inventory_2_outlined,
                          const Color(0xFF0F172A),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 28),

                // قسم الرسم البياني للمبيعات
                Text(
                  'مخطط مبيعات آخر 7 أيام',
                  style: GoogleFonts.ibmPlexSansArabic(
                    fontSize: 17,
                    fontWeight: FontWeight.bold,
                    color: AppTheme.textDark,
                  ),
                ),
                const SizedBox(height: 12),
                _AnimatedSlideFade(
                  delayMs: 300,
                  child: Container(
                    height: 225,
                    padding: const EdgeInsets.only(right: 16, left: 10, top: 18, bottom: 10),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppTheme.borderSubtle),
                    ),
                    child: spots.isEmpty
                        ? Center(
                            child: Text(
                              'لا توجد بيانات مبيعات كافية لعرض المخطط',
                              style: GoogleFonts.ibmPlexSansArabic(color: AppTheme.textMuted),
                            ),
                          )
                        : LineChart(
                            LineChartData(
                              gridData: FlGridData(
                                show: true,
                                drawVerticalLine: false,
                                getDrawingHorizontalLine: (value) => const FlLine(
                                  color: Color(0xFFF1F5F9),
                                  strokeWidth: 1,
                                ),
                              ),
                              titlesData: FlTitlesData(
                                show: true,
                                rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                                topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                                bottomTitles: AxisTitles(
                                  sideTitles: SideTitles(
                                    showTitles: true,
                                    getTitlesWidget: (value, meta) {
                                      final int index = value.toInt();
                                      if (index >= 0 && index < dates.length) {
                                        return Padding(
                                          padding: const EdgeInsets.only(top: 8.0),
                                          child: Text(
                                            dates[index],
                                            style: GoogleFonts.ibmPlexSansArabic(fontSize: 10, color: AppTheme.textMuted),
                                          ),
                                        );
                                      }
                                      return const Text('');
                                    },
                                  ),
                                ),
                                leftTitles: AxisTitles(
                                  sideTitles: SideTitles(
                                    showTitles: true,
                                    reservedSize: 40,
                                    getTitlesWidget: (value, meta) {
                                      return Text(
                                        '${value.toInt()}',
                                        style: GoogleFonts.ibmPlexSansArabic(fontSize: 10, color: AppTheme.textMuted),
                                      );
                                    },
                                  ),
                                ),
                              ),
                              borderData: FlBorderData(show: false),
                              minX: 0,
                              maxX: (spots.length - 1).toDouble(),
                              minY: 0,
                              maxY: maxAmount * 1.2,
                              lineBarsData: [
                                LineChartBarData(
                                  spots: spots,
                                  isCurved: true,
                                  color: AppTheme.primaryCyan,
                                  barWidth: 3.5,
                                  isStrokeCapRound: true,
                                  dotData: const FlDotData(show: true),
                                  belowBarData: BarAreaData(
                                    show: true,
                                    gradient: LinearGradient(
                                      colors: [
                                        AppTheme.primaryCyan.withOpacity(0.18),
                                        AppTheme.primaryCyan.withOpacity(0.0),
                                      ],
                                      begin: Alignment.topCenter,
                                      end: Alignment.bottomCenter,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                  ),
                ),
                const SizedBox(height: 28),

                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'أحدث الطلبات',
                      style: GoogleFonts.ibmPlexSansArabic(
                        fontSize: 17,
                        fontWeight: FontWeight.bold,
                        color: AppTheme.textDark,
                      ),
                    ),
                    TextButton(
                      onPressed: () {
                        final mainController = Get.find<MainController>();
                        mainController.changePage(1);
                      },
                      child: Text(
                        'عرض الكل',
                        style: GoogleFonts.ibmPlexSansArabic(
                          fontWeight: FontWeight.bold,
                          color: AppTheme.primaryCyan,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                if (recentOrders.isEmpty)
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(28.0),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppTheme.borderSubtle),
                    ),
                    child: Text(
                      'لا توجد طلبات حديثة',
                      textAlign: TextAlign.center,
                      style: GoogleFonts.ibmPlexSansArabic(color: AppTheme.textMuted),
                    ),
                  )
                else
                  ListView.builder(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    itemCount: recentOrders.length,
                    itemBuilder: (context, index) {
                      final order = recentOrders[index];
                      final statusColor = _statusColor(order['status']);
                      return _AnimatedSlideFade(
                        delayMs: 60 * index,
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: AppTheme.borderSubtle),
                          ),
                          child: ListTile(
                            leading: CircleAvatar(
                              backgroundColor: AppTheme.primaryCyan.withOpacity(0.1),
                              child: const Icon(
                                Icons.receipt_long_outlined,
                                color: AppTheme.primaryCyan,
                                size: 20,
                              ),
                            ),
                            title: Text(
                              'طلب #${order['orderNumber']}',
                              style: GoogleFonts.ibmPlexSansArabic(fontWeight: FontWeight.bold, fontSize: 14),
                            ),
                            subtitle: Text(
                              '${order['totalAmount']} ريال',
                              style: GoogleFonts.ibmPlexSansArabic(color: AppTheme.textMuted, fontSize: 13),
                            ),
                            trailing: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: statusColor.withOpacity(0.12),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                _translateStatus(order['status']),
                                style: GoogleFonts.ibmPlexSansArabic(
                                  color: statusColor,
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                            onTap: () {
                              Get.toNamed(
                                Routes.ORDER_DETAILS,
                                arguments: {'orderId': order['id']},
                              );
                            },
                          ),
                        ),
                      );
                    },
                  ),
              ],
            ),
          ),
        );
      }),
    );
  }

  Color _statusColor(String? status) {
    switch (status) {
      case 'delivered':
        return AppTheme.primaryCyan;
      case 'cancelled':
        return const Color(0xFFDC2626);
      case 'preparing':
      case 'on_the_way':
        return const Color(0xFF2563EB);
      default:
        return const Color(0xFFD97706);
    }
  }

  String _translateStatus(String? status) {
    switch (status) {
      case 'pending':
      case 'new':
        return 'جديد';
      case 'preparing':
        return 'جاري التجهيز';
      case 'on_the_way':
        return 'في الطريق';
      case 'delivered':
        return 'تم التوصيل';
      case 'cancelled':
        return 'ملغي';
      default:
        return status ?? '';
    }
  }

  Widget _buildStatCard(
    String title,
    String value,
    IconData icon,
    Color color,
  ) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.borderSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: color.withOpacity(0.1),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: color, size: 22),
          ),
          const SizedBox(height: 12),
          Text(
            title,
            style: GoogleFonts.ibmPlexSansArabic(color: AppTheme.textMuted, fontSize: 12.5),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: GoogleFonts.ibmPlexSansArabic(
              fontWeight: FontWeight.bold,
              fontSize: 17,
              color: AppTheme.textDark,
            ),
          ),
        ],
      ),
    );
  }
}

class _AnimatedSlideFade extends StatelessWidget {
  final Widget child;
  final int delayMs;

  const _AnimatedSlideFade({required this.child, this.delayMs = 0});

  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0.0, end: 1.0),
      duration: Duration(milliseconds: 350 + delayMs),
      curve: Curves.easeOutCubic,
      builder: (context, value, childWidget) {
        return Opacity(
          opacity: value,
          child: Transform.translate(
            offset: Offset(0, 14 * (1 - value)),
            child: childWidget,
          ),
        );
      },
      child: child,
    );
  }
}
