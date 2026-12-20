import 'dart:convert';
import 'dart:typed_data';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:image_picker/image_picker.dart';
import '../controllers/settings_controller.dart';
import '../../auth/controllers/auth_controller.dart';
import '../../../core/network/api_client.dart';
import '../../../core/utils/image_helper.dart';
import '../../../routes/app_pages.dart';

class StoreSettingsScreen extends StatefulWidget {
  const StoreSettingsScreen({super.key});

  @override
  State<StoreSettingsScreen> createState() => _StoreSettingsScreenState();
}

class _StoreSettingsScreenState extends State<StoreSettingsScreen> {
  final SettingsController settingsController = Get.put(SettingsController());
  final AuthController authController = Get.find<AuthController>();

  final TextEditingController nameArController = TextEditingController();
  final TextEditingController nameEnController = TextEditingController();
  final TextEditingController descriptionController = TextEditingController();
  final TextEditingController minOrderController = TextEditingController();
  final TextEditingController deliveryFeeController = TextEditingController();
  final TextEditingController freeDeliveryThresholdController = TextEditingController();
  final TextEditingController workingHoursController = TextEditingController();
  final TextEditingController whatsappController = TextEditingController();
  final TextEditingController deliveryPolicyController = TextEditingController();
  final TextEditingController returnPolicyController = TextEditingController();
  final TextEditingController termsAndConditionsController = TextEditingController();

  final TextEditingController facebookController = TextEditingController();
  final TextEditingController instagramController = TextEditingController();
  final TextEditingController tiktokController = TextEditingController();
  final TextEditingController websiteController = TextEditingController();

  Uint8List? _selectedLogoBytes;
  String? _base64Logo;
  String? _existingLogo;

  Uint8List? _selectedCoverBytes;
  String? _base64Cover;
  String? _existingCover;
  bool _isUploadingImages = false;

  final ImagePicker _picker = ImagePicker();

  @override
  void dispose() {
    nameArController.dispose();
    nameEnController.dispose();
    descriptionController.dispose();
    minOrderController.dispose();
    deliveryFeeController.dispose();
    freeDeliveryThresholdController.dispose();
    workingHoursController.dispose();
    whatsappController.dispose();
    deliveryPolicyController.dispose();
    returnPolicyController.dispose();
    termsAndConditionsController.dispose();
    facebookController.dispose();
    instagramController.dispose();
    tiktokController.dispose();
    websiteController.dispose();
    super.dispose();
  }

  Future<void> _pickLogo() async {
    final XFile? image = await _picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: 85,
      maxWidth: 800,
    );

    if (image != null) {
      final rawBytes = await image.readAsBytes();
      final result = await compressImageToWebp(
        rawBytes,
        minWidth: 400,
        minHeight: 400,
        quality: 75,
      );
      if (!mounted) return;
      setState(() {
        _selectedLogoBytes = result.bytes;
        _base64Logo = result.dataUri;
      });
    }
  }

  Future<void> _pickCover() async {
    final XFile? image = await _picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: 85,
      maxWidth: 1200,
    );

    if (image != null) {
      final rawBytes = await image.readAsBytes();
      final result = await compressImageToWebp(
        rawBytes,
        minWidth: 960,
        minHeight: 540,
        quality: 75,
      );
      if (!mounted) return;
      setState(() {
        _selectedCoverBytes = result.bytes;
        _base64Cover = result.dataUri;
      });
    }
  }

  void showPendingDialog() {
    Get.dialog(
      AlertDialog(
        title: const Text('حسابك قيد المراجعة', style: TextStyle(fontWeight: FontWeight.bold)),
        content: const Text(
          'عذراً، يجب موافقة الإدارة على متجرك أولاً لتتمكن من استخدام هذه الميزة أو تعديل الإعدادات.',
          style: TextStyle(fontSize: 15),
        ),
        actions: [
          TextButton(onPressed: () => Get.back(), child: const Text('حسناً')),
        ],
      ),
    );
  }

  void _populateFields(Map<dynamic, dynamic> store) {
    if (store.isEmpty) return;
    nameArController.text = store['nameAr']?.toString() ?? '';
    nameEnController.text = store['nameEn']?.toString() ?? '';
    descriptionController.text = store['description']?.toString() ?? '';
    minOrderController.text = store['minOrderAmount']?.toString() ?? '0';
    deliveryFeeController.text = store['deliveryFee']?.toString() ?? '0';
    freeDeliveryThresholdController.text = store['freeDeliveryThreshold']?.toString() ?? '0';
    workingHoursController.text = store['workingHours']?.toString() ?? '';
    whatsappController.text = store['whatsappNumber']?.toString() ?? '';
    deliveryPolicyController.text = store['deliveryPolicy']?.toString() ?? '';
    returnPolicyController.text = store['returnPolicy']?.toString() ?? '';
    termsAndConditionsController.text = store['termsAndConditions']?.toString() ?? '';

    _existingLogo = store['logo']?.toString();
    _existingCover = store['cover']?.toString();

    Map<String, dynamic> social = {};
    final rawSocial = store['socialLinks'];
    if (rawSocial is String && rawSocial.trim().isNotEmpty) {
      try {
        final decoded = jsonDecode(rawSocial);
        if (decoded is Map) {
          social = Map<String, dynamic>.from(decoded);
        }
      } catch (_) {}
    } else if (rawSocial is Map) {
      social = Map<String, dynamic>.from(rawSocial);
    }

    facebookController.text = social['facebook']?.toString() ?? '';
    instagramController.text = social['instagram']?.toString() ?? '';
    tiktokController.text = social['tiktok']?.toString() ?? '';
    websiteController.text = social['website']?.toString() ?? '';
  }

  @override
  void initState() {
    super.initState();

    if (settingsController.storeDetails.isNotEmpty) {
      _populateFields(settingsController.storeDetails);
    }

    ever(settingsController.storeDetails, (store) {
      if (mounted) _populateFields(store);
    });
  }

  ImageProvider? _resolveImage(Uint8List? memBytes, String? existingUrl) {
    if (memBytes != null) return MemoryImage(memBytes);
    if (existingUrl != null && existingUrl.isNotEmpty) {
      if (existingUrl.startsWith('data:image') && existingUrl.contains(',')) {
        try {
          return MemoryImage(base64Decode(existingUrl.split(',')[1]));
        } catch (_) {
          return null;
        }
      }
      return CachedNetworkImageProvider(ApiClient.resolveMediaUrl(existingUrl));
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final coverProvider = _resolveImage(_selectedCoverBytes, _existingCover);
    final logoProvider = _resolveImage(_selectedLogoBytes, _existingLogo);

    return Scaffold(
      appBar: AppBar(
        title: const Text('إعدادات المتجر'),
        centerTitle: true,
        actions: [
          IconButton(
            icon: const Icon(Icons.local_offer),
            tooltip: 'العروض والكوبونات',
            onPressed: () {
              final isPending = authController.currentStore['status'] == 'pending';
              if (isPending) {
                showPendingDialog();
              } else {
                Get.toNamed(Routes.OFFERS);
              }
            },
          ),
          IconButton(
            icon: const Icon(Icons.card_membership),
            tooltip: 'الاشتراكات',
            onPressed: () {
              final isPending = authController.currentStore['status'] == 'pending';
              if (isPending) {
                showPendingDialog();
              } else {
                Get.toNamed(Routes.SUBSCRIPTIONS);
              }
            },
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          await settingsController.fetchStoreDetails();
          await settingsController.fetchSubscriptionDetails();
        },
        color: const Color(0xFF059669),
        child: Obx(() {
          if (settingsController.isLoading.value) {
            return const Center(
              child: CircularProgressIndicator(color: Color(0xFF059669)),
            );
          }

          return SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                GestureDetector(
                  onTap: _pickCover,
                  child: Container(
                    height: 160,
                    decoration: BoxDecoration(
                      color: Colors.grey[200],
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: Colors.grey[300]!),
                      image: coverProvider != null
                          ? DecorationImage(image: coverProvider, fit: BoxFit.cover)
                          : null,
                    ),
                    child: coverProvider == null
                        ? const Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(Icons.add_photo_alternate, size: 40, color: Colors.grey),
                              SizedBox(height: 8),
                              Text('إضافة غلاف المتجر (Cover)', style: TextStyle(color: Colors.grey)),
                            ],
                          )
                        : null,
                  ),
                ),
                const SizedBox(height: 16),

                Center(
                  child: Stack(
                    children: [
                      GestureDetector(
                        onTap: _pickLogo,
                        child: Container(
                          width: 110,
                          height: 110,
                          decoration: BoxDecoration(
                            color: Colors.grey[100],
                            shape: BoxShape.circle,
                            border: Border.all(color: const Color(0xFF059669), width: 3),
                            image: logoProvider != null
                                ? DecorationImage(image: logoProvider, fit: BoxFit.cover)
                                : null,
                          ),
                          child: logoProvider == null
                              ? const Icon(Icons.store, size: 50, color: Colors.grey)
                              : null,
                        ),
                      ),
                      Positioned(
                        bottom: 0,
                        right: 0,
                        child: GestureDetector(
                          onTap: _pickLogo,
                          child: Container(
                            padding: const EdgeInsets.all(6),
                            decoration: const BoxDecoration(
                              color: Color(0xFF059669),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(Icons.camera_alt, color: Colors.white, size: 18),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),

                TextFormField(
                  controller: nameArController,
                  decoration: const InputDecoration(labelText: 'اسم المتجر (بالعربية)'),
                ),
                const SizedBox(height: 16),

                TextFormField(
                  controller: nameEnController,
                  decoration: const InputDecoration(labelText: 'اسم المتجر (بالإنجليزية)'),
                ),
                const SizedBox(height: 16),

                TextFormField(
                  controller: descriptionController,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'وصف المتجر',
                    alignLabelWithHint: true,
                  ),
                ),
                const SizedBox(height: 16),

                TextFormField(
                  controller: workingHoursController,
                  decoration: const InputDecoration(
                    labelText: 'ساعات العمل (مثال: يومياً 9 صباحاً - 11 مساءً)',
                    prefixIcon: Icon(Icons.access_time_outlined),
                  ),
                ),
                const SizedBox(height: 16),

                TextFormField(
                  controller: minOrderController,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'الحد الأدنى للطلب (ريال)'),
                ),
                const SizedBox(height: 16),

                TextFormField(
                  controller: deliveryFeeController,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'رسوم التوصيل (ريال)'),
                ),
                const SizedBox(height: 16),

                TextFormField(
                  controller: freeDeliveryThresholdController,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'حد التوصيل المجاني (ريال — 0 للتعطيل)',
                    prefixIcon: Icon(Icons.local_shipping_outlined),
                  ),
                ),
                const SizedBox(height: 16),

                TextFormField(
                  controller: whatsappController,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(
                    labelText: 'رقم واتساب لاستقبال الطلبات',
                    prefixIcon: Icon(Icons.chat),
                  ),
                ),
                const SizedBox(height: 16),

                TextFormField(
                  controller: deliveryPolicyController,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'سياسة التوصيل',
                    alignLabelWithHint: true,
                  ),
                ),
                const SizedBox(height: 16),

                TextFormField(
                  controller: returnPolicyController,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'سياسة الاسترجاع والاستبدال',
                    alignLabelWithHint: true,
                  ),
                ),
                const SizedBox(height: 16),

                TextFormField(
                  controller: termsAndConditionsController,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'الشروط والأحكام الخاصة بالمتجر',
                    alignLabelWithHint: true,
                  ),
                ),
                const SizedBox(height: 24),

                const Text(
                  'روابط التواصل الاجتماعي',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 12),

                TextFormField(
                  controller: facebookController,
                  decoration: const InputDecoration(
                    labelText: 'رابط فيسبوك',
                    prefixIcon: Icon(Icons.facebook, color: Colors.blue),
                  ),
                ),
                const SizedBox(height: 12),

                TextFormField(
                  controller: instagramController,
                  decoration: const InputDecoration(
                    labelText: 'رابط إنستغرام',
                    prefixIcon: Icon(Icons.camera_alt, color: Colors.pink),
                  ),
                ),
                const SizedBox(height: 12),

                TextFormField(
                  controller: tiktokController,
                  decoration: const InputDecoration(
                    labelText: 'رابط تيك توك',
                    prefixIcon: Icon(Icons.music_note),
                  ),
                ),
                const SizedBox(height: 12),

                TextFormField(
                  controller: websiteController,
                  decoration: const InputDecoration(
                    labelText: 'رابط موقع الويب الخاص بك',
                    prefixIcon: Icon(Icons.language, color: Colors.teal),
                  ),
                ),
                const SizedBox(height: 32),

                ElevatedButton(
                  onPressed: (settingsController.isSaving.value || _isUploadingImages)
                      ? null
                      : () async {
                          final isPending = authController.currentStore['status'] == 'pending';
                          if (isPending) {
                            showPendingDialog();
                          } else {
                            final Map<String, dynamic> updateData = {
                              'nameAr': nameArController.text,
                              'nameEn': nameEnController.text,
                              'description': descriptionController.text,
                              'workingHours': workingHoursController.text,
                              'whatsappNumber': whatsappController.text,
                              'deliveryPolicy': deliveryPolicyController.text,
                              'returnPolicy': returnPolicyController.text,
                              'termsAndConditions': termsAndConditionsController.text,
                              'minOrderAmount': double.tryParse(minOrderController.text) ?? 0.0,
                              'deliveryFee': double.tryParse(deliveryFeeController.text) ?? 0.0,
                              'freeDeliveryThreshold':
                                  double.tryParse(freeDeliveryThresholdController.text) ?? 0.0,
                              'socialLinks': {
                                'facebook': facebookController.text,
                                'instagram': instagramController.text,
                                'tiktok': tiktokController.text,
                                'website': websiteController.text,
                              }
                            };

                            if (_selectedLogoBytes != null || _selectedCoverBytes != null) {
                              setState(() => _isUploadingImages = true);
                              final api = ApiClient();
                              final uploads = await Future.wait<String?>([
                                _selectedLogoBytes != null
                                    ? uploadWebpImage(
                                        api,
                                        _selectedLogoBytes!,
                                        folder: 'stores',
                                        fallbackDataUri: _base64Logo,
                                      )
                                    : Future.value(_base64Logo),
                                _selectedCoverBytes != null
                                    ? uploadWebpImage(
                                        api,
                                        _selectedCoverBytes!,
                                        folder: 'stores',
                                        fallbackDataUri: _base64Cover,
                                      )
                                    : Future.value(_base64Cover),
                              ]);
                              if (mounted) setState(() => _isUploadingImages = false);
                              if (uploads[0] != null) updateData['logo'] = uploads[0];
                              if (uploads[1] != null) updateData['cover'] = uploads[1];
                            } else {
                              if (_base64Logo != null) updateData['logo'] = _base64Logo;
                              if (_base64Cover != null) updateData['cover'] = _base64Cover;
                            }

                            settingsController.updateStoreDetails(updateData);
                          }
                        },
                  child: (settingsController.isSaving.value || _isUploadingImages)
                      ? const CircularProgressIndicator(color: Colors.white)
                      : const Text(
                          'حفظ التعديلات',
                          style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                        ),
                ),
              ],
            ),
          );
        }),
      ),
    );
  }
}
