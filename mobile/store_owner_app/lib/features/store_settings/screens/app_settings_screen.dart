import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../auth/controllers/auth_controller.dart';
import '../../../core/controllers/theme_controller.dart';
import '../../../routes/app_pages.dart';
import '../controllers/settings_controller.dart';
import 'policy_screen.dart';

class AppSettingsScreen extends StatelessWidget {
  const AppSettingsScreen({super.key});

  Future<void> _launchURL(String urlString) async {
    if (urlString.isEmpty) return;
    final Uri uri = Uri.parse(urlString);
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (e) {
      Get.snackbar('تنبيه', 'تعذر فتح الرابط');
    }
  }

  @override
  Widget build(BuildContext context) {
    final AuthController authController = Get.find<AuthController>();
    final SettingsController settingsController = Get.put(SettingsController());
    final ThemeController themeController = Get.find<ThemeController>();
    final isDriver = authController.currentUser['role'] == 'store_driver';

    return Scaffold(
      appBar: AppBar(title: const Text('الإعدادات'), centerTitle: true),
      body: ListView(
        padding: const EdgeInsets.all(16.0),
        children: [
          const Text(
            'المظهر والراحة',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Color(0xFF059669)),
          ),
          const SizedBox(height: 8),
          Obx(
            () => Card(
              child: SwitchListTile(
                secondary: Icon(
                  themeController.isDarkMode.value ? Icons.dark_mode : Icons.light_mode,
                  color: const Color(0xFF059669),
                ),
                title: const Text('الوضع الداكن', style: TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text(themeController.isDarkMode.value ? 'مفعّل' : 'الوضع الفاتح'),
                value: themeController.isDarkMode.value,
                activeThumbColor: const Color(0xFF059669),
                onChanged: (val) => themeController.toggleDarkMode(val),
              ),
            ),
          ),
          const SizedBox(height: 20),

          if (!isDriver) ...[
            const Text(
              'الحساب والمالية والاشتراكات',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Color(0xFF059669)),
            ),
            const SizedBox(height: 8),
            Card(
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(Icons.account_balance_wallet_outlined, color: Color(0xFF059669)),
                    title: const Text('السجل المالي والعمولات'),
                    trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                    onTap: () => Get.toNamed(Routes.LEDGER),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(Icons.store, color: Colors.blue),
                    title: const Text('إعدادات المتجر'),
                    trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                    onTap: () => Get.toNamed(Routes.STORE_SETTINGS),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(Icons.delivery_dining_outlined, color: Colors.teal),
                    title: const Text('إدارة مناديب التوصيل'),
                    trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                    onTap: () => Get.toNamed(Routes.DRIVERS),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(Icons.card_membership, color: Colors.orange),
                    title: const Text('إدارة الاشتراكات والخطط'),
                    trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                    onTap: () {
                      final isPending = authController.currentStore['status'] == 'pending';
                      if (isPending) {
                        Get.snackbar('تنبيه', 'حسابك قيد المراجعة، لا يمكنك ترقية الاشتراك حالياً');
                      } else {
                        Get.toNamed(Routes.SUBSCRIPTIONS);
                      }
                    },
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(Icons.local_offer, color: Colors.green),
                    title: const Text('العروض والكوبونات'),
                    trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                    onTap: () {
                      final isPending = authController.currentStore['status'] == 'pending';
                      if (isPending) {
                        Get.snackbar('تنبيه', 'حسابك قيد المراجعة، لا يمكنك إضافة عروض حالياً');
                      } else {
                        Get.toNamed(Routes.OFFERS);
                      }
                    },
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),
          ],

          const Text(
            'حول المنصة',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Color(0xFF059669)),
          ),
          const SizedBox(height: 8),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.gavel, color: Colors.brown),
                  title: const Text('شروط وأحكام المنصة'),
                  trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                  onTap: () {
                    final terms =
                        settingsController.platformSettings['termsAndConditions'] ?? 'لا توجد شروط وأحكام حالياً.';
                    Get.to(() => PolicyScreen(title: 'شروط وأحكام المنصة', content: terms));
                  },
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.privacy_tip, color: Colors.teal),
                  title: const Text('سياسة الخصوصية'),
                  trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                  onTap: () {
                    final privacy =
                        settingsController.platformSettings['privacyPolicy'] ?? 'لا توجد سياسة خصوصية حالياً.';
                    Get.to(() => PolicyScreen(title: 'سياسة الخصوصية', content: privacy));
                  },
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),

          const Text(
            'الدعم والمساعدة',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Color(0xFF059669)),
          ),
          const SizedBox(height: 8),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.confirmation_num_outlined, color: Color(0xFF059669)),
                  title: const Text('تذاكر الدعم الفني'),
                  trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                  onTap: () => Get.toNamed(Routes.SUPPORT),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.support_agent, color: Colors.indigo),
                  title: const Text('الدعم المباشر (واتساب)'),
                  trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                  onTap: () {
                    _launchURL('https://wa.me/967777777777?text=مرحباً، أحتاج إلى مساعدة بخصوص متجري');
                  },
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.help_outline, color: Colors.blueGrey),
                  title: const Text('الأسئلة الشائعة'),
                  trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                  onTap: () {
                    Get.to(() => const PolicyScreen(
                      title: 'الأسئلة الشائعة',
                      content: 'س: كيف أضيف منتج؟\n'
                          'ج: من لوحة التحكم، اضغط على "المنتجات" ثم "إضافة منتج".\n\n'
                          'س: كيف أتابع العمولات؟\n'
                          'ج: من الإعدادات > السجل المالي والعمولات أو من بطاقة السجل المالي بالرئيسية.\n\n'
                          'س: كيف أغير باقتي؟\n'
                          'ج: من الإعدادات > إدارة الاشتراكات والخطط.',
                    ));
                  },
                ),
              ],
            ),
          ),
          const SizedBox(height: 28),

          ElevatedButton.icon(
            onPressed: () {
              Get.dialog(
                AlertDialog(
                  title: const Text('تسجيل الخروج', style: TextStyle(fontWeight: FontWeight.bold)),
                  content: const Text('هل أنت متأكد أنك تريد تسجيل الخروج؟'),
                  actions: [
                    TextButton(
                      onPressed: () => Get.back(),
                      child: const Text('إلغاء', style: TextStyle(color: Colors.grey)),
                    ),
                    TextButton(
                      onPressed: () {
                        Get.back();
                        authController.logout();
                      },
                      child: const Text('تأكيد', style: TextStyle(color: Colors.red)),
                    ),
                  ],
                ),
              );
            },
            icon: const Icon(Icons.logout),
            label: const Text('تسجيل الخروج', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.red.shade50,
              foregroundColor: Colors.red,
              padding: const EdgeInsets.symmetric(vertical: 16),
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
                side: BorderSide(color: Colors.red.shade200),
              ),
            ),
          ),
          const SizedBox(height: 14),
          ElevatedButton.icon(
            onPressed: () {
              Get.dialog(
                AlertDialog(
                  title: const Text('حذف الحساب', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.red)),
                  content: const Text(
                    'هل أنت متأكد أنك تريد حذف حسابك نهائياً؟ سيتم حذف جميع بياناتك ومتاجرك المرتبطة. لا يمكن التراجع عن هذا الإجراء.',
                  ),
                  actions: [
                    TextButton(
                      onPressed: () => Get.back(),
                      child: const Text('إلغاء', style: TextStyle(color: Colors.grey)),
                    ),
                    TextButton(
                      onPressed: () {
                        Get.back();
                        authController.deleteAccount();
                      },
                      child: const Text('حذف نهائي', style: TextStyle(color: Colors.red)),
                    ),
                  ],
                ),
              );
            },
            icon: const Icon(Icons.delete_forever),
            label: const Text('حذف الحساب نهائياً', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.red.shade600,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 16),
              elevation: 0,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            ),
          ),
          const SizedBox(height: 20),
          const Center(
            child: Text('الإصدار 1.0.0', style: TextStyle(color: Colors.grey, fontSize: 12)),
          ),
        ],
      ),
    );
  }
}
