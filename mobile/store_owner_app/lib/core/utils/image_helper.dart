import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter_image_compress/flutter_image_compress.dart';
import '../network/api_client.dart';

bool _isWebpBytes(Uint8List bytes) {
  return bytes.length >= 12 &&
      bytes[0] == 0x52 &&
      bytes[1] == 0x49 &&
      bytes[2] == 0x46 &&
      bytes[3] == 0x46 &&
      bytes[8] == 0x57 &&
      bytes[9] == 0x45 &&
      bytes[10] == 0x42 &&
      bytes[11] == 0x50;
}

bool _isPngBytes(Uint8List bytes) {
  return bytes.length >= 4 &&
      bytes[0] == 0x89 &&
      bytes[1] == 0x50 &&
      bytes[2] == 0x4E &&
      bytes[3] == 0x47;
}

/// يضغط الصورة ويحوّلها إلى صيغة WebP لتقليل الحجم، مع الرجوع الآمن للصيغة الأصلية عند تعذر التحويل
Future<({Uint8List bytes, String dataUri})> compressImageToWebp(
  Uint8List rawBytes, {
  int minWidth = 800,
  int minHeight = 800,
  int quality = 75,
}) async {
  Uint8List outputBytes = rawBytes;

  if (!kIsWeb) {
    try {
      final compressed = await FlutterImageCompress.compressWithList(
        rawBytes,
        minWidth: minWidth,
        minHeight: minHeight,
        quality: quality,
        format: CompressFormat.webp,
      );
      if (compressed.isNotEmpty) {
        outputBytes = Uint8List.fromList(compressed);
      }
    } catch (_) {
      outputBytes = rawBytes;
    }
  }

  final String mimeType = _isWebpBytes(outputBytes)
      ? 'image/webp'
      : (_isPngBytes(outputBytes) ? 'image/png' : 'image/jpeg');

  return (
    bytes: outputBytes,
    dataUri: 'data:$mimeType;base64,${base64Encode(outputBytes)}',
  );
}

/// يرفع الصورة المضغوطة (WebP) إلى الخادم/Cloudinary ويرجع رابطها المختصر،
/// مع رجوع آمن إلى Data URI إذا تعذر الرفع مؤقتاً.
Future<String?> uploadWebpImage(
  ApiClient apiClient,
  Uint8List bytes, {
  String folder = 'general',
  String? fallbackDataUri,
}) async {
  try {
    final formData = FormData.fromMap({
      'folder': folder,
      'image': MultipartFile.fromBytes(
        bytes,
        filename: '${folder}_${DateTime.now().millisecondsSinceEpoch}.webp',
        contentType: DioMediaType('image', 'webp'),
      ),
    });
    final res = await apiClient.post('/upload/single', data: formData);
    if (res.statusCode == 200 && res.data is Map) {
      final data = res.data['data'];
      if (data is Map) {
        final cloudUrl = (data['secure_url'] ?? data['url'])?.toString();
        if (cloudUrl != null && cloudUrl.isNotEmpty) {
          return cloudUrl;
        }
      }
    }
  } catch (_) {}
  return fallbackDataUri;
}
