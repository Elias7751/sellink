import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import '../controllers/coupon_controller.dart';
import '../../auth/controllers/auth_controller.dart';
import '../../../core/theme/app_theme.dart';

class CouponsScreen extends StatelessWidget {
  const CouponsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final CouponController controller = Get.put(CouponController());
    final AuthController authController = Get.find<AuthController>();

    final capabilities = authController.currentStore['capabilities'] is Map
        ? authController.currentStore['capabilities'] as Map
        : {};
    final bool canCreateCoupons = capabilities['canCreateCoupons'] != false;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          'كوبونات الخصم',
          style: GoogleFonts.ibmPlexSansArabic(fontWeight: FontWeight.bold),
        ),
        centerTitle: true,
      ),
      body: Column(
        children: [
          if (!canCreateCoupons)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFFEF3C7),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFF59E0B)),
              ),
              child: const Row(
                children: [
                  Icon(Icons.lock_outline, color: Color(0xFFB45309)),
                  SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'تم إيقاف صلاحية إنشاء كوبونات جديدة لهذا المتجر من قِبل الإدارة.',
                      style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Color(0xFF92400E)),
                    ),
                  ),
                ],
              ),
            ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: controller.fetchStoreCoupons,
              color: AppTheme.primaryCyan,
              child: Obx(() {
                if (controller.isLoading.value) {
                  return const Center(
                    child: CircularProgressIndicator(color: AppTheme.primaryCyan),
                  );
                }

                if (controller.coupons.isEmpty) {
                  return ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    children: [
                      const SizedBox(height: 120),
                      Center(
                        child: Column(
                          children: [
                            Icon(Icons.confirmation_number_outlined, size: 70, color: AppTheme.greyColor.withValues(alpha: 0.6)),
                            const SizedBox(height: 12),
                            const Text('لا توجد كوبونات خصم لمتجرك حالياً', style: TextStyle(fontSize: 16, color: AppTheme.textMuted)),
                          ],
                        ),
                      ),
                    ],
                  );
                }

                return ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: controller.coupons.length,
                  itemBuilder: (context, index) {
                    final c = controller.coupons[index];
                    final bool isActive = c['isActive'] == true;
                    final bool isPercent = c['discountType'] == 'percentage';
                    return Card(
                      margin: const EdgeInsets.only(bottom: 12),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                        side: const BorderSide(color: AppTheme.borderSubtle),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                              decoration: BoxDecoration(
                                color: AppTheme.primaryCyan.withValues(alpha: 0.1),
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Text(
                                c['code'] ?? '',
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                  color: AppTheme.primaryCyan,
                                  fontSize: 14,
                                ),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    isPercent
                                        ? 'خصم ${c['discountValue']}%'
                                        : 'خصم ${c['discountValue']} ريال',
                                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14.5),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'الاستخدام: ${c['usedCount'] ?? 0} / ${c['usageLimit'] ?? 'غير محدود'}',
                                    style: const TextStyle(fontSize: 12, color: AppTheme.textMuted),
                                  ),
                                ],
                              ),
                            ),
                            Switch(
                              value: isActive,
                              activeTrackColor: AppTheme.primaryCyan,
                              onChanged: (val) => controller.toggleCouponStatus(c['id'], val),
                            ),
                          ],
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
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () {
          if (!canCreateCoupons) {
            Get.snackbar('صلاحية مقيدة', 'إنشاء الكوبونات غير مفعل لمتجرك من قِبل الإدارة');
            return;
          }
          _showCreateCouponDialog(context, controller);
        },
        backgroundColor: AppTheme.primaryCyan,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add),
        label: const Text('كوبون جديد'),
      ),
    );
  }

  void _showCreateCouponDialog(BuildContext context, CouponController controller) {
    final codeCtrl = TextEditingController();
    final valueCtrl = TextEditingController();
    final minOrderCtrl = TextEditingController(text: '0');
    final limitCtrl = TextEditingController(text: '50');
    String discountType = 'percentage';

    Get.dialog(
      StatefulBuilder(
        builder: (context, setState) => AlertDialog(
          title: const Text('إنشاء كوبون خصم جديد'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: codeCtrl,
                  decoration: const InputDecoration(labelText: 'رمز الكوبون (مثال: SAVE20)'),
                  textCapitalization: TextCapitalization.characters,
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: discountType,
                  decoration: const InputDecoration(labelText: 'نوع الخصم'),
                  items: const [
                    DropdownMenuItem(value: 'percentage', child: Text('نسبة مئوية (%)')),
                    DropdownMenuItem(value: 'fixed', child: Text('مبلغ ثابت (ريال)')),
                  ],
                  onChanged: (v) => setState(() => discountType = v ?? 'percentage'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: valueCtrl,
                  keyboardType: TextInputType.number,
                  decoration: InputDecoration(
                    labelText: discountType == 'percentage' ? 'نسبة الخصم (%)' : 'قيمة الخصم (ريال)',
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: minOrderCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'الحد الأدنى للطلب (ريال)'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: limitCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'الحد الأقصى لعدد الاستخدامات'),
                ),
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
                        final code = codeCtrl.text.trim().toUpperCase();
                        final val = double.tryParse(valueCtrl.text.trim()) ?? 0;
                        if (code.isEmpty || val <= 0) {
                          Get.snackbar('تنبيه', 'يرجى إدخال رمز الكوبون وقيمة خصم صحيحة');
                          return;
                        }
                        final now = DateTime.now();
                        final ok = await controller.createCoupon({
                          'code': code,
                          'discountType': discountType,
                          'discountValue': val,
                          'minOrderAmount': double.tryParse(minOrderCtrl.text.trim()) ?? 0,
                          'startDate': now.toIso8601String(),
                          'endDate': now.add(const Duration(days: 30)).toIso8601String(),
                          'usageLimit': int.tryParse(limitCtrl.text.trim()) ?? 50,
                        });
                        if (ok) Get.back();
                      },
                style: ElevatedButton.styleFrom(backgroundColor: AppTheme.primaryCyan),
                child: controller.isSaving.value
                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                    : const Text('إنشاء'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
