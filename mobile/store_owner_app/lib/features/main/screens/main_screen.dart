import 'package:flutter/material.dart';
import 'package:get/get.dart';
import '../controllers/main_controller.dart';
import '../../auth/controllers/auth_controller.dart';
import '../../dashboard/screens/dashboard_screen.dart';
import '../../orders/screens/orders_screen.dart';
import '../../products/screens/products_screen.dart';
import '../../store_settings/screens/app_settings_screen.dart';
import '../../../core/theme/app_theme.dart';

class MainScreen extends StatelessWidget {
  const MainScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final MainController controller = Get.put(MainController());
    final AuthController authController = Get.find<AuthController>();

    final List<Widget> pages = const [
      DashboardScreen(),
      OrdersScreen(),
      ProductsScreen(),
      AppSettingsScreen(),
    ];

    return Scaffold(
      body: Obx(() {
        final isDriver = authController.currentUser['role'] == 'store_driver';
        final activePages = isDriver
            ? const [OrdersScreen(), AppSettingsScreen()]
            : pages;
        final safeIndex = controller.currentIndex.value >= activePages.length
            ? 0
            : controller.currentIndex.value;
        final isPending = !isDriver && authController.currentStore['status'] == 'pending';
        return Column(
          children: [
            if (isDriver)
              Container(
                color: AppTheme.primaryDark,
                padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 16),
                child: SafeArea(
                  bottom: false,
                  child: Row(
                    children: [
                      const Icon(Icons.delivery_dining, color: AppTheme.primaryGreen, size: 20),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'وضع المندوب: ${authController.currentUser['fullName'] ?? ''}',
                          style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.bold),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            if (isPending)
              Container(
                color: const Color(0xFFD97706),
                padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 16),
                child: SafeArea(
                  bottom: false,
                  child: Row(
                    children: [
                      const Icon(Icons.warning_amber_rounded, color: Colors.white),
                      const SizedBox(width: 12),
                      const Expanded(
                        child: Text(
                          'متجرك قيد المراجعة حالياً. لن تتمكن من إضافة منتجات أو استقبال طلبات حتى يتم التفعيل.',
                          style: TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.bold),
                        ),
                      ),
                      TextButton(
                        onPressed: () {
                          Get.dialog(
                            AlertDialog(
                              title: const Text('تواصل مع الدعم الفني'),
                              content: const Text(
                                'لتفعيل متجرك أو الاستفسار، يرجى التواصل مع الإدارة عبر الواتساب:\n\nرقم الدعم: 777777777',
                                style: TextStyle(fontSize: 15),
                              ),
                              actions: [
                                TextButton(
                                  onPressed: () => Get.back(),
                                  child: const Text('إغلاق'),
                                ),
                              ],
                            ),
                          );
                        },
                        child: const Text(
                          'تواصل معنا',
                          style: TextStyle(
                            color: Colors.white,
                            decoration: TextDecoration.underline,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      )
                    ],
                  ),
                ),
              ),
            Expanded(
              child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 220),
                switchInCurve: Curves.easeOut,
                switchOutCurve: Curves.easeIn,
                child: KeyedSubtree(
                  key: ValueKey<int>(safeIndex),
                  child: activePages[safeIndex],
                ),
              ),
            ),
          ],
        );
      }),
      bottomNavigationBar: Obx(() {
        final isDriver = authController.currentUser['role'] == 'store_driver';
        final isDark = Theme.of(context).brightness == Brightness.dark;
        final safeIndex = isDriver && controller.currentIndex.value >= 2
            ? 0
            : controller.currentIndex.value;
        return Container(
          decoration: BoxDecoration(
            color: isDark ? AppTheme.surfaceDark : AppTheme.surfaceWhite,
            border: Border(
              top: BorderSide(
                color: isDark ? AppTheme.borderDark : AppTheme.borderSubtle,
                width: 1,
              ),
            ),
          ),
          child: BottomNavigationBar(
            currentIndex: safeIndex,
            onTap: controller.changePage,
            type: BottomNavigationBarType.fixed,
            backgroundColor: isDark ? AppTheme.surfaceDark : AppTheme.surfaceWhite,
            selectedItemColor: AppTheme.primaryCyan,
            unselectedItemColor: AppTheme.greyColor,
            selectedLabelStyle: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12),
            unselectedLabelStyle: const TextStyle(fontWeight: FontWeight.normal, fontSize: 12),
            elevation: 0,
            items: isDriver
                ? const [
                    BottomNavigationBarItem(
                      icon: Icon(Icons.receipt_long_outlined),
                      activeIcon: Icon(Icons.receipt_long_rounded),
                      label: 'الطلبات المسندة',
                    ),
                    BottomNavigationBarItem(
                      icon: Icon(Icons.settings_outlined),
                      activeIcon: Icon(Icons.settings_rounded),
                      label: 'حسابي',
                    ),
                  ]
                : const [
              BottomNavigationBarItem(
                icon: Padding(
                  padding: EdgeInsets.only(bottom: 4),
                  child: Icon(Icons.dashboard_outlined),
                ),
                activeIcon: Padding(
                  padding: EdgeInsets.only(bottom: 4),
                  child: Icon(Icons.dashboard_rounded),
                ),
                label: 'الرئيسية',
              ),
              BottomNavigationBarItem(
                icon: Padding(
                  padding: EdgeInsets.only(bottom: 4),
                  child: Icon(Icons.receipt_long_outlined),
                ),
                activeIcon: Padding(
                  padding: EdgeInsets.only(bottom: 4),
                  child: Icon(Icons.receipt_long_rounded),
                ),
                label: 'الطلبات',
              ),
              BottomNavigationBarItem(
                icon: Padding(
                  padding: EdgeInsets.only(bottom: 4),
                  child: Icon(Icons.inventory_2_outlined),
                ),
                activeIcon: Padding(
                  padding: EdgeInsets.only(bottom: 4),
                  child: Icon(Icons.inventory_2_rounded),
                ),
                label: 'المنتجات',
              ),
              BottomNavigationBarItem(
                icon: Padding(
                  padding: EdgeInsets.only(bottom: 4),
                  child: Icon(Icons.settings_outlined),
                ),
                activeIcon: Padding(
                  padding: EdgeInsets.only(bottom: 4),
                  child: Icon(Icons.settings_rounded),
                ),
                label: 'الإعدادات',
              ),
            ],
          ),
        );
      }),
    );
  }
}
