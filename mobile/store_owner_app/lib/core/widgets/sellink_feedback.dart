import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';

enum SellinkFeedbackType { success, error, warning, info }

/// نظام رسائل منبثقة (Popups & Floating Toasts) متحرك بهوية Sellink للتاجر
class SellinkFeedback {
  SellinkFeedback._();

  static ({Color color, Color softBg, IconData icon}) _styleFor(
    SellinkFeedbackType type,
  ) {
    switch (type) {
      case SellinkFeedbackType.success:
        return (
          color: const Color(0xFF059669),
          softBg: const Color(0xFFD1FAE5),
          icon: Icons.check_circle_rounded,
        );
      case SellinkFeedbackType.error:
        return (
          color: const Color(0xFFDC2626),
          softBg: const Color(0xFFFEE2E2),
          icon: Icons.error_rounded,
        );
      case SellinkFeedbackType.warning:
        return (
          color: const Color(0xFFD97706),
          softBg: const Color(0xFFFEF3C7),
          icon: Icons.warning_amber_rounded,
        );
      case SellinkFeedbackType.info:
        return (
          color: const Color(0xFF0284C7),
          softBg: const Color(0xFFE0F2FE),
          icon: Icons.info_rounded,
        );
    }
  }

  /// إشعار منبثق عائم سريع يختفي تلقائياً خلال 3 ثوانٍ
  static void toast(
    String title,
    String message, {
    SellinkFeedbackType type = SellinkFeedbackType.info,
    Duration duration = const Duration(seconds: 3),
  }) {
    final style = _styleFor(type);

    if (type == SellinkFeedbackType.success) {
      HapticFeedback.lightImpact();
    } else if (type == SellinkFeedbackType.error) {
      HapticFeedback.heavyImpact();
    } else {
      HapticFeedback.selectionClick();
    }

    if (Get.isSnackbarOpen) {
      Get.closeCurrentSnackbar();
    }

    final isDark = Get.isDarkMode;
    Get.rawSnackbar(
      snackPosition: SnackPosition.TOP,
      duration: duration,
      animationDuration: const Duration(milliseconds: 260),
      forwardAnimationCurve: Curves.easeOutBack,
      reverseAnimationCurve: Curves.easeIn,
      backgroundColor: isDark ? const Color(0xFF1E293B) : Colors.white,
      borderRadius: 16,
      margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      borderColor: style.color.withValues(alpha: 0.35),
      borderWidth: 1.2,
      boxShadows: [
        BoxShadow(
          color: style.color.withValues(alpha: 0.16),
          blurRadius: 18,
          offset: const Offset(0, 6),
        ),
      ],
      isDismissible: true,
      messageText: Row(
        children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(
              color: style.softBg.withValues(alpha: isDark ? 0.18 : 1.0),
              borderRadius: BorderRadius.circular(11),
            ),
            child: Icon(style.icon, color: style.color, size: 22),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  title,
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 13.5,
                    color: isDark ? Colors.white : const Color(0xFF0F172A),
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  message,
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12.5,
                    height: 1.3,
                    color: isDark
                        ? const Color(0xFFCBD5E1)
                        : const Color(0xFF475569),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  static void toastSuccess(String title, String message) =>
      toast(title, message, type: SellinkFeedbackType.success);

  static void toastError(String title, String message) =>
      toast(title, message, type: SellinkFeedbackType.error);

  static void toastWarning(String title, String message) =>
      toast(title, message, type: SellinkFeedbackType.warning);

  static void toastInfo(String title, String message) =>
      toast(title, message, type: SellinkFeedbackType.info);

  /// نافذة منبثقة متحركة عند إتمام عملية مهمة
  static Future<void> showPopup({
    required String title,
    required String message,
    SellinkFeedbackType type = SellinkFeedbackType.success,
    String buttonText = 'حسناً',
    VoidCallback? onConfirm,
    String? badgeText,
    Duration? autoCloseAfter,
  }) async {
    final ctx = Get.overlayContext ?? Get.context;
    if (ctx == null) {
      toast(title, message, type: type);
      onConfirm?.call();
      return;
    }

    if (type == SellinkFeedbackType.success) {
      HapticFeedback.mediumImpact();
    } else if (type == SellinkFeedbackType.error) {
      HapticFeedback.heavyImpact();
    } else {
      HapticFeedback.selectionClick();
    }

    final style = _styleFor(type);
    final reducedMotion = MediaQuery.disableAnimationsOf(ctx);
    bool isDialogOpen = true;
    BuildContext? activeDialogCtx;

    if (autoCloseAfter != null) {
      Future.delayed(autoCloseAfter, () {
        final dCtx = activeDialogCtx;
        if (isDialogOpen && dCtx != null && dCtx.mounted) {
          Navigator.of(dCtx).pop();
        }
      });
    }

    await showGeneralDialog<void>(
      context: ctx,
      barrierDismissible: true,
      barrierLabel: title,
      barrierColor: Colors.black.withValues(alpha: 0.45),
      transitionDuration: Duration(milliseconds: reducedMotion ? 0 : 280),
      pageBuilder: (dialogCtx, _, _) {
        activeDialogCtx = dialogCtx;
        final isDark = Theme.of(dialogCtx).brightness == Brightness.dark;
        return Center(
          child: Material(
            color: Colors.transparent,
            child: Container(
              width: MediaQuery.of(dialogCtx).size.width * 0.86,
              constraints: const BoxConstraints(maxWidth: 380),
              padding: const EdgeInsets.fromLTRB(22, 26, 22, 20),
              decoration: BoxDecoration(
                color: isDark ? const Color(0xFF1E293B) : Colors.white,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(
                  color: style.color.withValues(alpha: 0.25),
                  width: 1.2,
                ),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.18),
                    blurRadius: 28,
                    offset: const Offset(0, 14),
                  ),
                ],
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _AnimatedStatusIcon(
                    icon: style.icon,
                    color: style.color,
                    softBg: style.softBg.withValues(alpha: isDark ? 0.18 : 1.0),
                    reducedMotion: reducedMotion,
                  ),
                  if (badgeText != null && badgeText.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: style.color.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        badgeText,
                        style: TextStyle(
                          color: style.color,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                  const SizedBox(height: 14),
                  Text(
                    title,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: isDark ? Colors.white : const Color(0xFF0F172A),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    message,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 14,
                      height: 1.45,
                      color: isDark
                          ? const Color(0xFFCBD5E1)
                          : const Color(0xFF475569),
                    ),
                  ),
                  const SizedBox(height: 22),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: () {
                        Navigator.of(dialogCtx).pop();
                        onConfirm?.call();
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: style.color,
                        foregroundColor: Colors.white,
                        elevation: 0,
                        padding: const EdgeInsets.symmetric(vertical: 13),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      child: Text(
                        buttonText,
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
      transitionBuilder: (dialogCtx, anim, _, child) {
        if (reducedMotion) return child;
        final curved = CurvedAnimation(
          parent: anim,
          curve: Curves.easeOutBack,
          reverseCurve: Curves.easeIn,
        );
        return FadeTransition(
          opacity: anim,
          child: ScaleTransition(
            scale: Tween<double>(begin: 0.84, end: 1.0).animate(curved),
            child: child,
          ),
        );
      },
    ).whenComplete(() {
      isDialogOpen = false;
      activeDialogCtx = null;
    });
  }

  static Future<void> successPopup({
    required String title,
    required String message,
    String buttonText = 'تم',
    VoidCallback? onConfirm,
    String? badgeText,
    Duration? autoCloseAfter,
  }) =>
      showPopup(
        title: title,
        message: message,
        type: SellinkFeedbackType.success,
        buttonText: buttonText,
        onConfirm: onConfirm,
        badgeText: badgeText,
        autoCloseAfter: autoCloseAfter,
      );

  static Future<void> errorPopup({
    required String title,
    required String message,
    String buttonText = 'حسناً',
  }) =>
      showPopup(
        title: title,
        message: message,
        type: SellinkFeedbackType.error,
        buttonText: buttonText,
      );
}

class _AnimatedStatusIcon extends StatefulWidget {
  final IconData icon;
  final Color color;
  final Color softBg;
  final bool reducedMotion;

  const _AnimatedStatusIcon({
    required this.icon,
    required this.color,
    required this.softBg,
    required this.reducedMotion,
  });

  @override
  State<_AnimatedStatusIcon> createState() => _AnimatedStatusIconState();
}

class _AnimatedStatusIconState extends State<_AnimatedStatusIcon>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: Duration(milliseconds: widget.reducedMotion ? 0 : 480),
    )..forward();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scale = CurvedAnimation(
      parent: _controller,
      curve: Curves.elasticOut,
    );
    return ScaleTransition(
      scale: widget.reducedMotion
          ? const AlwaysStoppedAnimation(1.0)
          : Tween<double>(begin: 0.4, end: 1.0).animate(scale),
      child: Container(
        width: 74,
        height: 74,
        decoration: BoxDecoration(
          color: widget.softBg,
          shape: BoxShape.circle,
          border: Border.all(
            color: widget.color.withValues(alpha: 0.28),
            width: 2,
          ),
        ),
        child: Icon(widget.icon, color: widget.color, size: 42),
      ),
    );
  }
}
