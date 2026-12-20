import 'dart:typed_data';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import '../controllers/product_controller.dart';
import '../../../core/network/api_client.dart';
import '../../../core/utils/image_helper.dart';
import 'package:image_picker/image_picker.dart';
import 'package:image_cropper/image_cropper.dart';

class AddEditProductScreen extends StatefulWidget {
  const AddEditProductScreen({super.key});

  @override
  State<AddEditProductScreen> createState() => _AddEditProductScreenState();
}

class _AddEditProductScreenState extends State<AddEditProductScreen> {
  final ProductController productController = Get.put(ProductController());

  final TextEditingController nameController = TextEditingController();
  final TextEditingController priceController = TextEditingController();
  final TextEditingController descriptionController = TextEditingController();

  bool isEditMode = false;
  String? productId;
  bool isActive = true;
  bool _isUploadingImage = false;
  Uint8List? _selectedImageBytes;
  String? _base64Image;
  List<String> _existingImages = [];
  List<Map<String, dynamic>> _variants = [];

  final ImagePicker _picker = ImagePicker();

  Future<void> _pickImage() async {
    final XFile? image = await _picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: 75,
      maxWidth: 1024,
      maxHeight: 1024,
    );

    if (image != null) {
      Uint8List bytes;
      if (kIsWeb) {
        bytes = await image.readAsBytes();
      } else {
        final CroppedFile? croppedFile = await ImageCropper().cropImage(
          sourcePath: image.path,
          uiSettings: [
            AndroidUiSettings(
              toolbarTitle: 'قص الصورة',
              toolbarColor: const Color(0xFF059669),
              toolbarWidgetColor: Colors.white,
              initAspectRatio: CropAspectRatioPreset.original,
              lockAspectRatio: false,
              aspectRatioPresets: [
                CropAspectRatioPreset.square,
                CropAspectRatioPreset.ratio3x2,
                CropAspectRatioPreset.original,
                CropAspectRatioPreset.ratio4x3,
                CropAspectRatioPreset.ratio16x9
              ],
            ),
            IOSUiSettings(
              title: 'قص الصورة',
              aspectRatioPresets: [
                CropAspectRatioPreset.square,
                CropAspectRatioPreset.ratio3x2,
                CropAspectRatioPreset.original,
                CropAspectRatioPreset.ratio4x3,
                CropAspectRatioPreset.ratio16x9
              ],
            ),
          ],
        );
        if (croppedFile == null) return;
        bytes = await croppedFile.readAsBytes();
      }

      final result = await compressImageToWebp(
        bytes,
        minWidth: 1024,
        minHeight: 1024,
        quality: 78,
      );

      if (!mounted) return;
      setState(() {
        _selectedImageBytes = result.bytes;
        _base64Image = result.dataUri;
      });
    }
  }

  @override
  void initState() {
    super.initState();

    // التحقق مما إذا كنا في وضع التعديل
    if (Get.arguments != null && Get.arguments['product'] != null) {
      isEditMode = true;
      final product = Get.arguments['product'];
      productId = product['id'];

      nameController.text = product['name'] ?? '';
      priceController.text = product['price']?.toString() ?? '';
      descriptionController.text = product['description'] ?? '';
      isActive = product['status'] == 'active';
      if (product['images'] != null && product['images'].isNotEmpty) {
        _existingImages = List<String>.from(product['images']);
      }
      if (product['variants'] != null) {
        _variants = List<Map<String, dynamic>>.from(
          (product['variants'] as List).map((v) => {
            'attributeName': v['attributeName'] ?? '',
            'attributeValue': v['attributeValue'] ?? '',
            'additionalPrice': double.tryParse(v['additionalPrice']?.toString() ?? '0') ?? 0.0,
            'stock': int.tryParse(v['stock']?.toString() ?? '999') ?? 999,
          }),
        );
      }
    }
  }

  void _addVariantDialog() {
    final attributeNameController = TextEditingController();
    final attributeValueController = TextEditingController();
    final additionalPriceController = TextEditingController(text: '0');
    final stockController = TextEditingController(text: '999');

    Get.dialog(
      AlertDialog(
        title: const Text(
          'إضافة خيار جديد للمنتج',
          style: TextStyle(fontWeight: FontWeight.bold),
        ),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: attributeNameController,
                decoration: const InputDecoration(
                  labelText: 'نوع الخيار (مثال: اللون، المقاس)',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: attributeValueController,
                decoration: const InputDecoration(
                  labelText: 'قيمة الخيار (مثال: أحمر، XL)',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: additionalPriceController,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'السعر الإضافي (ريال)',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: stockController,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'كمية المخزون',
                ),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Get.back(),
            child: const Text('إلغاء'),
          ),
          ElevatedButton(
            onPressed: () {
              if (attributeNameController.text.isEmpty ||
                  attributeValueController.text.isEmpty) {
                Get.snackbar('تنبيه', 'يرجى ملء نوع وقيمة الخيار');
                return;
              }
              setState(() {
                _variants.add({
                  'attributeName': attributeNameController.text,
                  'attributeValue': attributeValueController.text,
                  'additionalPrice': double.tryParse(additionalPriceController.text) ?? 0.0,
                  'stock': int.tryParse(stockController.text) ?? 999,
                });
              });
              Get.back();
            },
            child: const Text('إضافة'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(
          isEditMode ? 'تعديل المنتج' : 'إضافة منتج جديد',
          style: const TextStyle(fontWeight: FontWeight.bold),
        ),
        centerTitle: true,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // رفع الصورة
            GestureDetector(
              onTap: _pickImage,
              child: Container(
                height: 150,
                decoration: BoxDecoration(
                  color: Colors.grey[200],
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: Colors.grey[400]!,
                    style: BorderStyle.solid,
                  ),
                  image: _selectedImageBytes != null
                      ? DecorationImage(
                          image: MemoryImage(_selectedImageBytes!),
                          fit: BoxFit.cover,
                        )
                      : (_existingImages.isNotEmpty
                          ? DecorationImage(
                              image: NetworkImage(_existingImages[0]),
                              fit: BoxFit.cover,
                            )
                          : null),
                ),
                child: _selectedImageBytes == null && _existingImages.isEmpty
                    ? Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.add_a_photo, size: 40, color: Colors.grey[600]),
                          const SizedBox(height: 8),
                          Text(
                            'إضافة صورة للمنتج',
                            style: TextStyle(color: Colors.grey[600]),
                          ),
                        ],
                      )
                    : null,
              ),
            ),
            const SizedBox(height: 24),

            TextFormField(
              controller: nameController,
              decoration: InputDecoration(
                labelText: 'اسم المنتج',
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
            ),
            const SizedBox(height: 16),

            TextFormField(
              controller: priceController,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(
                labelText: 'السعر (ريال)',
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
            ),
            const SizedBox(height: 16),

            TextFormField(
              controller: descriptionController,
              maxLines: 4,
              decoration: InputDecoration(
                labelText: 'وصف المنتج',
                alignLabelWithHint: true,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
            ),
            const SizedBox(height: 24),

            // قسم الخيارات المتنوعة
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'خيارات المنتج المتنوعة (الألوان، المقاسات...)',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
                ),
                TextButton.icon(
                  onPressed: _addVariantDialog,
                  icon: const Icon(Icons.add),
                  label: const Text('إضافة خيار'),
                ),
              ],
            ),
            const SizedBox(height: 8),
            if (_variants.isEmpty)
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.grey[100],
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Center(
                  child: Text(
                    'لا توجد خيارات مضافة للمنتج حالياً',
                    style: TextStyle(color: Colors.grey),
                  ),
                ),
              )
            else
              ListView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: _variants.length,
                itemBuilder: (context, index) {
                  final variant = _variants[index];
                  return Card(
                    margin: const EdgeInsets.only(bottom: 8),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: ListTile(
                      title: Text(
                        '${variant['attributeName']}: ${variant['attributeValue']}',
                        style: const TextStyle(fontWeight: FontWeight.bold),
                      ),
                      subtitle: Text(
                        'السعر الإضافي: +${variant['additionalPrice']} ريال | المخزون: ${variant['stock']}',
                        style: const TextStyle(fontSize: 12),
                      ),
                      trailing: IconButton(
                        icon: const Icon(Icons.delete, color: Colors.red),
                        onPressed: () {
                          setState(() {
                            _variants.removeAt(index);
                          });
                        },
                      ),
                    ),
                  );
                },
              ),
            const SizedBox(height: 16),

            SwitchListTile(
              title: const Text('المنتج نشط ومتاح للبيع'),
              value: isActive,
              activeColor: const Color(0xFF059669),
              onChanged: (value) {
                setState(() {
                  isActive = value;
                });
              },
            ),
            const SizedBox(height: 32),

            Obx(
              () => ElevatedButton(
                onPressed: (productController.isSaving.value || _isUploadingImage)
                    ? null
                    : () async {
                        if (nameController.text.isEmpty ||
                            priceController.text.isEmpty) {
                          Get.snackbar('تنبيه', 'يرجى إدخال اسم وسعر المنتج');
                          return;
                        }

                        List<String> imagesToSave = [];
                        if (_selectedImageBytes != null) {
                          setState(() => _isUploadingImage = true);
                          final uploadedUrl = await uploadWebpImage(
                            ApiClient(),
                            _selectedImageBytes!,
                            folder: 'products',
                            fallbackDataUri: _base64Image,
                          );
                          if (mounted) setState(() => _isUploadingImage = false);
                          if (uploadedUrl != null && uploadedUrl.isNotEmpty) {
                            imagesToSave.add(uploadedUrl);
                          }
                        } else if (_base64Image != null) {
                          imagesToSave.add(_base64Image!);
                        } else if (_existingImages.isNotEmpty) {
                          imagesToSave = _existingImages;
                        }

                        final productData = {
                          'name': nameController.text,
                          'price': double.tryParse(priceController.text) ?? 0.0,
                          'description': descriptionController.text,
                          'status': isActive ? 'active' : 'hidden',
                          'images': imagesToSave,
                          'variants': _variants,
                        };

                        if (isEditMode) {
                          productController.updateProduct(
                            productId!,
                            productData,
                          );
                        } else {
                          productController.addProduct(
                            productData,
                            onSuccessClear: () {
                              // تفريغ الحقول لإضافة منتج جديد
                              nameController.clear();
                              priceController.clear();
                              descriptionController.clear();
                              setState(() {
                                _selectedImageBytes = null;
                                _base64Image = null;
                                _existingImages = [];
                                _variants = [];
                                isActive = true;
                              });
                            },
                          );
                        }
                      },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF059669),
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: (productController.isSaving.value || _isUploadingImage)
                    ? const CircularProgressIndicator(color: Colors.white)
                    : Text(
                        isEditMode ? 'حفظ التعديلات' : 'إضافة المنتج',
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
