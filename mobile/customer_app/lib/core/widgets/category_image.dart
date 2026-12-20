import 'dart:convert';
import 'dart:typed_data';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import '../network/api_client.dart';

Uint8List? _decodeDataUri(String raw) {
  if (!raw.startsWith('data:image')) return null;
  final commaIndex = raw.indexOf(',');
  if (commaIndex == -1 || commaIndex >= raw.length - 1) return null;
  try {
    final base64Part = raw.substring(commaIndex + 1).replaceAll(RegExp(r'\s+'), '');
    return base64Decode(base64Part);
  } catch (_) {
    return null;
  }
}

/// يختار مزوّد الصورة الأنسب مع تفعيل التخزين المؤقت للروابط ودعم Data URI القديم
ImageProvider resolveSellinkImageProvider(String rawUrl) {
  final trimmed = rawUrl.trim();
  final memoryBytes = _decodeDataUri(trimmed);
  if (memoryBytes != null) {
    return MemoryImage(memoryBytes);
  }
  return CachedNetworkImageProvider(ApiClient.resolveMediaUrl(trimmed));
}

/// يعرض صورة القسم/المتجر/المنتج عبر CachedNetworkImage مع دعم Base64 القديم،
/// وخلفية وأيقونة افتراضية أنيقة عند غياب الصورة أو تعذر تحميلها.
class CategoryImage extends StatelessWidget {
  final String? imageUrl;
  final double width;
  final double height;
  final double borderRadius;
  final double fallbackIconSize;

  const CategoryImage({
    super.key,
    required this.imageUrl,
    this.width = 68,
    this.height = 68,
    this.borderRadius = 14,
    this.fallbackIconSize = 28,
  });

  Widget _buildFallback() {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [
            Color(0xFFE6F7F1),
            Color(0xFFD1FAE5),
          ],
        ),
        borderRadius: BorderRadius.circular(borderRadius),
      ),
      alignment: Alignment.center,
      child: Icon(
        Icons.grid_view_rounded,
        color: const Color(0xFF059669),
        size: fallbackIconSize,
      ),
    );
  }

  Widget _buildPlaceholder() {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: const Color(0xFFF1F5F9),
        borderRadius: BorderRadius.circular(borderRadius),
      ),
      alignment: Alignment.center,
      child: SizedBox(
        width: fallbackIconSize * 0.65,
        height: fallbackIconSize * 0.65,
        child: const CircularProgressIndicator(
          strokeWidth: 2,
          color: Color(0xFF059669),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final raw = imageUrl?.trim() ?? '';
    if (raw.isEmpty) {
      return _buildFallback();
    }

    final memoryBytes = _decodeDataUri(raw);
    if (memoryBytes != null) {
      return ClipRRect(
        borderRadius: BorderRadius.circular(borderRadius),
        child: Image.memory(
          memoryBytes,
          width: width,
          height: height,
          fit: BoxFit.cover,
          gaplessPlayback: true,
          errorBuilder: (_, _, _) => _buildFallback(),
        ),
      );
    }

    final resolved = ApiClient.resolveMediaUrl(raw);
    return ClipRRect(
      borderRadius: BorderRadius.circular(borderRadius),
      child: CachedNetworkImage(
        imageUrl: resolved,
        width: width,
        height: height,
        fit: BoxFit.cover,
        fadeInDuration: const Duration(milliseconds: 220),
        memCacheWidth: width.isFinite ? (width * 2).round().clamp(120, 1000) : 800,
        placeholder: (_, _) => _buildPlaceholder(),
        errorWidget: (_, _, _) => _buildFallback(),
      ),
    );
  }
}
