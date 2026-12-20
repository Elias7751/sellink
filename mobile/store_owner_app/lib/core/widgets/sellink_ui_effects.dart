import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import '../network/api_client.dart';

/// مؤشر تحميل مخصص بهوية Sellink للتاجر
class SellinkLoader extends StatefulWidget {
  final String? label;
  final Color color;

  const SellinkLoader({
    super.key,
    this.label,
    this.color = const Color(0xFF059669),
  });

  @override
  State<SellinkLoader> createState() => _SellinkLoaderState();
}

class _SellinkLoaderState extends State<SellinkLoader>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1100),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          ScaleTransition(
            scale: Tween<double>(begin: 0.92, end: 1.06).animate(
              CurvedAnimation(parent: _controller, curve: Curves.easeInOut),
            ),
            child: Container(
              width: 54,
              height: 54,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: widget.color.withValues(alpha: 0.1),
                shape: BoxShape.circle,
              ),
              child: CircularProgressIndicator(
                strokeWidth: 3,
                color: widget.color,
              ),
            ),
          ),
          if (widget.label != null) ...[
            const SizedBox(height: 12),
            Text(
              widget.label!,
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: Color(0xFF64748B),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// صندوق وميض خفيف لتحميل القوائم والبطاقات
class SellinkShimmerBox extends StatefulWidget {
  final double width;
  final double height;
  final double radius;

  const SellinkShimmerBox({
    super.key,
    this.width = double.infinity,
    required this.height,
    this.radius = 12,
  });

  @override
  State<SellinkShimmerBox> createState() => _SellinkShimmerBoxState();
}

class _SellinkShimmerBoxState extends State<SellinkShimmerBox>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1300),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        final color = Color.lerp(
          const Color(0xFFE2E8F0),
          const Color(0xFFF1F5F9),
          _controller.value,
        )!;
        return Container(
          width: widget.width,
          height: widget.height,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(widget.radius),
          ),
        );
      },
    );
  }
}

/// هيكل تحميل تفاعلي لقوائم لوحة التاجر
class SellinkListSkeleton extends StatelessWidget {
  final int itemCount;

  const SellinkListSkeleton({super.key, this.itemCount = 5});

  @override
  Widget build(BuildContext context) {
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: itemCount,
      separatorBuilder: (_, _) => const SizedBox(height: 12),
      itemBuilder: (_, _) => const SellinkShimmerBox(height: 88, radius: 14),
    );
  }
}

/// حركة ضغط تفاعلية خفيفة
class SellinkTapScale extends StatefulWidget {
  final Widget child;
  final VoidCallback? onTap;

  const SellinkTapScale({
    super.key,
    required this.child,
    this.onTap,
  });

  @override
  State<SellinkTapScale> createState() => _SellinkTapScaleState();
}

class _SellinkTapScaleState extends State<SellinkTapScale> {
  double _scale = 1.0;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTapDown: (_) => setState(() => _scale = 0.96),
      onTapUp: (_) => setState(() => _scale = 1.0),
      onTapCancel: () => setState(() => _scale = 1.0),
      onTap: () {
        HapticFeedback.selectionClick();
        widget.onTap?.call();
      },
      child: AnimatedScale(
        scale: _scale,
        duration: const Duration(milliseconds: 110),
        curve: Curves.easeOut,
        child: widget.child,
      ),
    );
  }
}

/// حركة دخول متدرجة خفيفة للعناصر والبطاقات مع مراعاة تفضيل تقليل الحركة
class SellinkEntrance extends StatefulWidget {
  final Widget child;
  final int delayMs;
  final int durationMs;
  final double offsetY;

  const SellinkEntrance({
    super.key,
    required this.child,
    this.delayMs = 0,
    this.durationMs = 340,
    this.offsetY = 16,
  });

  @override
  State<SellinkEntrance> createState() => _SellinkEntranceState();
}

class _SellinkEntranceState extends State<SellinkEntrance>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _opacity;
  late final Animation<Offset> _slide;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: Duration(milliseconds: widget.durationMs),
    );
    _opacity = CurvedAnimation(parent: _controller, curve: Curves.easeOutCubic);
    _slide = Tween<Offset>(
      begin: Offset(0, widget.offsetY / 100),
      end: Offset.zero,
    ).animate(CurvedAnimation(parent: _controller, curve: Curves.easeOutCubic));

    if (widget.delayMs <= 0) {
      _controller.forward();
    } else {
      Future.delayed(Duration(milliseconds: widget.delayMs), () {
        if (mounted) _controller.forward();
      });
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.disableAnimationsOf(context)) {
      return widget.child;
    }
    return RepaintBoundary(
      child: FadeTransition(
        opacity: _opacity,
        child: SlideTransition(
          position: _slide,
          child: widget.child,
        ),
      ),
    );
  }
}

/// عداد رقمي متحرك لإظهار الإحصائيات والمبالغ بسلاسة
class SellinkAnimatedCounter extends StatelessWidget {
  final num value;
  final TextStyle? style;
  final String prefix;
  final String suffix;
  final int fractionDigits;

  const SellinkAnimatedCounter({
    super.key,
    required this.value,
    this.style,
    this.prefix = '',
    this.suffix = '',
    this.fractionDigits = 0,
  });

  @override
  Widget build(BuildContext context) {
    final target = value.toDouble();
    return TweenAnimationBuilder<double>(
      tween: Tween<double>(begin: 0, end: target),
      duration: const Duration(milliseconds: 650),
      curve: Curves.easeOutCubic,
      builder: (context, val, _) {
        final formatted = fractionDigits > 0
            ? val.toStringAsFixed(fractionDigits)
            : val.round().toString();
        return Text('$prefix$formatted$suffix', style: style);
      },
    );
  }
}

/// ظهور متلاشي وناعم للعناصر عند التمرير في القوائم
class SellinkScrollFadeItem extends StatelessWidget {
  final Widget child;
  final int index;

  const SellinkScrollFadeItem({
    super.key,
    required this.child,
    this.index = 0,
  });

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.disableAnimationsOf(context)) {
      return child;
    }
    final durationMs = 240 + ((index % 6) * 35);
    return RepaintBoundary(
      child: TweenAnimationBuilder<double>(
        tween: Tween<double>(begin: 0.0, end: 1.0),
        duration: Duration(milliseconds: durationMs),
        curve: Curves.easeOutCubic,
        child: child,
        builder: (context, val, inner) {
          return Opacity(
            opacity: val,
            child: Transform.translate(
              offset: Offset(0, 14 * (1 - val)),
              child: inner,
            ),
          );
        },
      ),
    );
  }
}

/// شريط أنيق يظهر فقط عند انقطاع الإنترنت مع زر إعادة محاولة سريع
class SellinkOfflineBanner extends StatelessWidget {
  final VoidCallback onRetry;

  const SellinkOfflineBanner({super.key, required this.onRetry});

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      if (!ApiClient.isOffline.value) {
        return const SizedBox.shrink();
      }
      return Container(
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: const Color(0xFFFEF3C7),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: const Color(0xFFF59E0B)),
        ),
        child: Row(
          children: [
            const Icon(Icons.wifi_off_rounded, color: Color(0xFFB45309), size: 20),
            const SizedBox(width: 10),
            const Expanded(
              child: Text(
                'لا يوجد اتصال بالإنترنت — تأكد من الشبكة للتحديث',
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF92400E),
                ),
              ),
            ),
            TextButton(
              onPressed: onRetry,
              style: TextButton.styleFrom(
                foregroundColor: const Color(0xFFB45309),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                minimumSize: Size.zero,
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              ),
              child: const Text('تحديث', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
            ),
          ],
        ),
      );
    });
  }
}
