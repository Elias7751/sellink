import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import '../../../core/controllers/theme_controller.dart';
import '../../../core/network/api_client.dart';
import '../../../routes/app_pages.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  final ApiClient _apiClient = ApiClient();

  Future<void> _showFaqs() async {
    try {
      final res = await _apiClient.get('/support/faq');
      var data = res.data;
      if (data is String) data = jsonDecode(data);
      final List faqs = data['data'] is List ? data['data'] : [];

      if (!mounted) return;
      showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
        builder: (ctx) => DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.65,
          maxChildSize: 0.9,
          builder: (_, scrollCtrl) => Column(
            children: [
              const SizedBox(height: 12),
              const Text(
                'الأسئلة الشائعة',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
              ),
              const Divider(),
              Expanded(
                child: faqs.isEmpty
                    ? const Center(child: Text('لا توجد أسئلة شائعة مضافة حالياً'))
                    : ListView.builder(
                        controller: scrollCtrl,
                        padding: const EdgeInsets.all(16),
                        itemCount: faqs.length,
                        itemBuilder: (_, i) {
                          final faq = faqs[i];
                          return Card(
                            margin: const EdgeInsets.only(bottom: 10),
                            child: ExpansionTile(
                              title: Text(
                                faq['question']?.toString() ?? '',
                                style: const TextStyle(fontWeight: FontWeight.bold),
                              ),
                              children: [
                                Padding(
                                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                                  child: Text(faq['answer']?.toString() ?? ''),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
              ),
            ],
          ),
        ),
      );
    } catch (_) {
      Get.snackbar('تنبيه', 'تعذر تحميل الأسئلة الشائعة حالياً');
    }
  }

  Future<void> _showLegalText(String title, String settingKey, String fallback) async {
    String content = fallback;
    try {
      final res = await _apiClient.get('/settings');
      var data = res.data;
      if (data is String) data = jsonDecode(data);
      final settings = data['data'];
      if (settings is Map && settings[settingKey] != null && settings[settingKey].toString().trim().isNotEmpty) {
        content = settings[settingKey].toString();
      }
    } catch (_) {}

    if (!mounted) return;
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title, style: const TextStyle(fontWeight: FontWeight.bold)),
        content: SingleChildScrollView(
          child: Text(content, style: const TextStyle(height: 1.6)),
        ),
        actions: [
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('حسناً'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final ThemeController themeController = Get.find<ThemeController>();

    return Scaffold(
      appBar: AppBar(title: const Text('الإعدادات'), centerTitle: true),
      body: ListView(
        padding: const EdgeInsets.all(16.0),
        children: [
          _buildSectionHeader('عام والمظهر'),
          Obx(
            () => Card(
              elevation: 0,
              margin: const EdgeInsets.only(bottom: 8),
              child: SwitchListTile(
                secondary: Icon(
                  themeController.isDarkMode.value ? Icons.dark_mode : Icons.light_mode,
                  color: Theme.of(context).primaryColor,
                ),
                title: const Text(
                  'الوضع الداكن',
                  style: TextStyle(fontWeight: FontWeight.w600),
                ),
                subtitle: Text(
                  themeController.isDarkMode.value ? 'مفعّل' : 'الوضع الفاتح',
                  style: const TextStyle(fontSize: 12),
                ),
                value: themeController.isDarkMode.value,
                activeThumbColor: const Color(0xFF059669),
                onChanged: (val) => themeController.toggleDarkMode(val),
              ),
            ),
          ),
          _buildListTile(
            context,
            icon: Icons.language,
            title: 'اللغة',
            subtitle: 'العربية',
            onTap: () {
              Get.snackbar('اللغة', 'التطبيق يعمل باللغة العربية حالياً');
            },
          ),
          _buildListTile(
            context,
            icon: Icons.notifications_outlined,
            title: 'الإشعارات',
            onTap: () => Get.toNamed(Routes.NOTIFICATIONS),
          ),
          const SizedBox(height: 24),
          _buildSectionHeader('المعلومات والدعم'),
          _buildListTile(
            context,
            icon: Icons.help_outline,
            title: 'الأسئلة الشائعة',
            onTap: _showFaqs,
          ),
          _buildListTile(
            context,
            icon: Icons.description_outlined,
            title: 'الشروط والأحكام',
            onTap: () => _showLegalText(
              'الشروط والأحكام',
              'termsAndConditions',
              'باستخدامك لمنصة Sellink فإنك توافق على الالتزام بسياسات الطلب والتوصيل واحترام حقوق المتاجر والمستخدمين.',
            ),
          ),
          _buildListTile(
            context,
            icon: Icons.privacy_tip_outlined,
            title: 'سياسة الخصوصية',
            onTap: () => _showLegalText(
              'سياسة الخصوصية',
              'privacyPolicy',
              'نحترم خصوصيتك في Sellink ونستخدم بيانات التوصيل والتواصل فقط لإتمام طلباتك وتحسين تجربتك.',
            ),
          ),
          _buildListTile(
            context,
            icon: Icons.info_outline,
            title: 'عن التطبيق',
            subtitle: 'الإصدار 1.0.0',
            onTap: () {
              showAboutDialog(
                context: context,
                applicationName: 'Sellink - تطبيق العميل',
                applicationVersion: '1.0.0',
                applicationIcon: const Icon(
                  Icons.shopping_bag,
                  size: 48,
                  color: Color(0xFF059669),
                ),
                children: const [
                  Text('منصة لتسوق المنتجات من مختلف المتاجر المحلية بسهولة وسرعة.'),
                ],
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildSectionHeader(String title) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8.0, right: 8.0),
      child: Text(
        title,
        style: TextStyle(
          fontSize: 16,
          fontWeight: FontWeight.bold,
          color: Colors.grey[500],
        ),
      ),
    );
  }

  Widget _buildListTile(
    BuildContext context, {
    required IconData icon,
    required String title,
    String? subtitle,
    required VoidCallback onTap,
  }) {
    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        leading: Icon(icon, color: Theme.of(context).primaryColor),
        title: Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
        subtitle: subtitle != null ? Text(subtitle, style: const TextStyle(fontSize: 12)) : null,
        trailing: const Icon(Icons.arrow_forward_ios, size: 16),
        onTap: onTap,
      ),
    );
  }
}
