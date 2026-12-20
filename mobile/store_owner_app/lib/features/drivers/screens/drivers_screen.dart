import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import '../controllers/driver_controller.dart';
import '../../../core/theme/app_theme.dart';

class DriversScreen extends StatelessWidget {
  const DriversScreen({super.key});

  List<String> _parsePerms(dynamic raw) {
    if (raw is List) return raw.map((e) => e.toString()).toList();
    if (raw is String) {
      try {
        final decoded = jsonDecode(raw);
        if (decoded is List) return decoded.map((e) => e.toString()).toList();
      } catch (_) {}
    }
    return [];
  }

  @override
  Widget build(BuildContext context) {
    final DriverController controller = Get.put(DriverController());

    return Scaffold(
      appBar: AppBar(
        title: Text(
          'مناديب التوصيل وصلاحياتهم',
          style: GoogleFonts.ibmPlexSansArabic(fontWeight: FontWeight.bold),
        ),
        centerTitle: true,
      ),
      body: RefreshIndicator(
        onRefresh: controller.fetchDrivers,
        color: AppTheme.primaryCyan,
        child: Obx(() {
          if (controller.isLoading.value) {
            return const Center(
              child: CircularProgressIndicator(color: AppTheme.primaryCyan),
            );
          }

          if (controller.drivers.isEmpty) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: [
                const SizedBox(height: 120),
                Center(
                  child: Column(
                    children: [
                      Icon(Icons.delivery_dining_outlined, size: 74, color: AppTheme.greyColor.withValues(alpha: 0.6)),
                      const SizedBox(height: 12),
                      const Text(
                        'لا يوجد مناديب توصيل مضافون لمتجرك',
                        style: TextStyle(fontSize: 16, color: AppTheme.textMuted),
                      ),
                      const SizedBox(height: 6),
                      const Text(
                        'أضف مندوباً وحدد الصلاحيات التي يمكنه تنفيذها',
                        style: TextStyle(fontSize: 13, color: AppTheme.textMuted),
                      ),
                    ],
                  ),
                ),
              ],
            );
          }

          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: controller.drivers.length,
            itemBuilder: (context, index) {
              final d = controller.drivers[index];
              final perms = _parsePerms(d['permissions']);
              final isActive = d['status'] == 'active';

              return Card(
                margin: const EdgeInsets.only(bottom: 12),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                  side: const BorderSide(color: AppTheme.borderSubtle),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          CircleAvatar(
                            backgroundColor: AppTheme.primaryCyan.withValues(alpha: 0.12),
                            child: const Icon(Icons.delivery_dining, color: AppTheme.primaryCyan),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  d['fullName'] ?? '',
                                  style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                                ),
                                Text(
                                  d['phone'] ?? '',
                                  style: const TextStyle(fontSize: 13, color: AppTheme.textMuted),
                                ),
                              ],
                            ),
                          ),
                          Switch(
                            value: isActive,
                            activeTrackColor: AppTheme.primaryCyan,
                            onChanged: (val) => controller.updateDriver(
                              d['id'],
                              status: val ? 'active' : 'blocked',
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: perms.map((p) {
                          final match = DriverController.availablePermissions.firstWhere(
                            (e) => e['key'] == p,
                            orElse: () => {'label': p},
                          );
                          return Chip(
                            label: Text(match['label'] ?? p, style: const TextStyle(fontSize: 11)),
                            backgroundColor: AppTheme.backgroundLight,
                            side: const BorderSide(color: AppTheme.borderSubtle),
                            visualDensity: VisualDensity.compact,
                          );
                        }).toList(),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.end,
                        children: [
                          TextButton.icon(
                            onPressed: () => _showEditPermissionsDialog(context, controller, d, perms),
                            icon: const Icon(Icons.tune, size: 16),
                            label: const Text('تعديل الصلاحيات'),
                          ),
                          TextButton.icon(
                            onPressed: () => controller.deleteDriver(d['id']),
                            icon: const Icon(Icons.delete_outline, size: 16, color: Color(0xFFDC2626)),
                            label: const Text('حذف', style: TextStyle(color: Color(0xFFDC2626))),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            },
          );
        }),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _showCreateDriverDialog(context, controller),
        backgroundColor: AppTheme.primaryCyan,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.person_add_alt_1),
        label: const Text('إضافة مندوب'),
      ),
    );
  }

  void _showCreateDriverDialog(BuildContext context, DriverController controller) {
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    final selectedPerms = <String>{
      'orders.view_assigned',
      'orders.pickup',
      'orders.deliver',
      'orders.view_map',
      'orders.call_customer',
    };

    Get.dialog(
      StatefulBuilder(
        builder: (context, setState) => AlertDialog(
          title: const Text('إضافة مندوب توصيل جديد'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                TextField(
                  controller: nameCtrl,
                  decoration: const InputDecoration(labelText: 'اسم المندوب'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'رقم الهاتف (لتسجيل الدخول)'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: passCtrl,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'كلمة المرور (6 أحرف فأكثر)'),
                ),
                const SizedBox(height: 14),
                const Text('صلاحيات المندوب:', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5)),
                const SizedBox(height: 6),
                ...DriverController.availablePermissions.map((item) {
                  final key = item['key']!;
                  return CheckboxListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    activeColor: AppTheme.primaryCyan,
                    title: Text(item['label']!, style: const TextStyle(fontSize: 12.5)),
                    value: selectedPerms.contains(key),
                    onChanged: (checked) {
                      setState(() {
                        if (checked == true) {
                          selectedPerms.add(key);
                        } else {
                          selectedPerms.remove(key);
                        }
                      });
                    },
                  );
                }),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Get.back(), child: const Text('إلغاء')),
            Obx(
              () => ElevatedButton(
                onPressed: controller.isSaving.value
                    ? null
                    : () async {
                        if (nameCtrl.text.trim().isEmpty ||
                            phoneCtrl.text.trim().isEmpty ||
                            passCtrl.text.length < 6) {
                          Get.snackbar('تنبيه', 'يرجى تعبئة الاسم والهاتف وكلمة مرور من 6 أحرف على الأقل');
                          return;
                        }
                        final ok = await controller.createDriver(
                          fullName: nameCtrl.text.trim(),
                          phone: phoneCtrl.text.trim(),
                          password: passCtrl.text,
                          permissions: selectedPerms.toList(),
                        );
                        if (ok) Get.back();
                      },
                style: ElevatedButton.styleFrom(backgroundColor: AppTheme.primaryCyan),
                child: controller.isSaving.value
                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                    : const Text('إنشاء الحساب'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showEditPermissionsDialog(
    BuildContext context,
    DriverController controller,
    dynamic driver,
    List<String> initialPerms,
  ) {
    final selectedPerms = initialPerms.toSet();
    Get.dialog(
      StatefulBuilder(
        builder: (context, setState) => AlertDialog(
          title: Text('صلاحيات: ${driver['fullName'] ?? ''}'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: DriverController.availablePermissions.map((item) {
                final key = item['key']!;
                return CheckboxListTile(
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  activeColor: AppTheme.primaryCyan,
                  title: Text(item['label']!, style: const TextStyle(fontSize: 13)),
                  value: selectedPerms.contains(key),
                  onChanged: (checked) {
                    setState(() {
                      if (checked == true) {
                        selectedPerms.add(key);
                      } else {
                        selectedPerms.remove(key);
                      }
                    });
                  },
                );
              }).toList(),
            ),
          ),
          actions: [
            TextButton(onPressed: () => Get.back(), child: const Text('إلغاء')),
            ElevatedButton(
              onPressed: () {
                Get.back();
                controller.updateDriver(driver['id'], permissions: selectedPerms.toList());
              },
              style: ElevatedButton.styleFrom(backgroundColor: AppTheme.primaryCyan),
              child: const Text('حفظ الصلاحيات'),
            ),
          ],
        ),
      ),
    );
  }
}
