import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:image_picker/image_picker.dart';
import '../network/api_client.dart';

/// يختار صورة إيصال التحويل من الاستوديو مع تقليص الحجم تلقائياً
Future<Uint8List?> pickReceiptImageBytes() async {
  final picker = ImagePicker();
  final XFile? picked = await picker.pickImage(
    source: ImageSource.gallery,
    imageQuality: 78,
    maxWidth: 1200,
    maxHeight: 1200,
  );
  if (picked == null) return null;
  return await picked.readAsBytes();
}

/// يرفع صورة الإيصال إلى السيرفر/Cloudinary بصيغة مضغوطة ويرجع رابطها المختصر
Future<String?> uploadReceiptBytes(
  ApiClient apiClient,
  Uint8List bytes,
) async {
  try {
    final formData = FormData.fromMap({
      'folder': 'receipts',
      'image': MultipartFile.fromBytes(
        bytes,
        filename: 'receipt_${DateTime.now().millisecondsSinceEpoch}.jpg',
        contentType: DioMediaType('image', 'jpeg'),
      ),
    });
    final res = await apiClient.post('/upload/single', data: formData);
    if (res.statusCode == 200 && res.data is Map) {
      final data = res.data['data'];
      if (data is Map) {
        final url = (data['secure_url'] ?? data['url'])?.toString();
        if (url != null && url.isNotEmpty) return url;
      }
    }
  } catch (_) {}

  // رجوع آمن عند تعذر الرفع مؤقتاً
  return 'data:image/jpeg;base64,${base64Encode(bytes)}';
}
