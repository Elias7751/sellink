import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:url_launcher/url_launcher.dart';
import '../controllers/auth_controller.dart';
import '../../../core/widgets/sellink_logo.dart';

class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final AuthController _authController = Get.find<AuthController>();
  final TextEditingController _identifierController = TextEditingController();
  final TextEditingController _otpController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  final TextEditingController _confirmPasswordController = TextEditingController();

  String _mode = 'request'; // 'request' | 'email_otp' | 'admin_manual'
  String? _maskedEmail;
  String? _supportPhone;
  String? _serverMessage;
  String? _debugOtp;
  bool _obscurePassword = true;

  @override
  void dispose() {
    _identifierController.dispose();
    _otpController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  Future<void> _submitRequest() async {
    final identifier = _identifierController.text.trim();
    if (identifier.isEmpty) {
      Get.snackbar('تنبيه', 'يرجى إدخال البريد الإلكتروني أو رقم الهاتف');
      return;
    }

    final result = await _authController.requestPasswordReset(identifier);
    if (result == null) return;

    setState(() {
      _serverMessage = result['message']?.toString();
      if (result['method'] == 'email') {
        _mode = 'email_otp';
        _maskedEmail = result['maskedEmail']?.toString();
        _debugOtp = result['otpDebug']?.toString();
      } else {
        _mode = 'admin_manual';
        _supportPhone = result['supportPhone']?.toString() ?? '777777777';
      }
    });
  }

  Future<void> _submitReset() async {
    final identifier = _identifierController.text.trim();
    final otp = _otpController.text.trim();
    final pass = _passwordController.text;
    final confirm = _confirmPasswordController.text;

    if (otp.length < 4) {
      Get.snackbar('تنبيه', 'يرجى إدخال رمز التحقق المرسل لبريدك');
      return;
    }
    if (pass.length < 6) {
      Get.snackbar('تنبيه', 'كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف');
      return;
    }
    if (pass != confirm) {
      Get.snackbar('تنبيه', 'كلمتا المرور غير متطابقتين');
      return;
    }

    final ok = await _authController.resetPasswordWithOtp(
      identifier: identifier,
      otp: otp,
      newPassword: pass,
    );
    if (ok && mounted) {
      Get.back();
    }
  }

  Future<void> _openSupportWhatsApp() async {
    final raw = (_supportPhone ?? '777777777').replaceAll(RegExp(r'\D'), '');
    final intlPhone = raw.startsWith('967') ? raw : '967$raw';
    final msg = Uri.encodeComponent(
      'مرحباً إدارة Sellink، أطلب استعادة كلمة المرور لحسابي (${_identifierController.text.trim()}).',
    );
    final uri = Uri.parse('https://wa.me/$intlPhone?text=$msg');
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      Get.snackbar('تنبيه', 'تعذر فتح تطبيق واتساب، يرجى التواصل على الرقم $_supportPhone');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('استعادة كلمة المرور')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Center(child: SellinkLogo(size: 82)),
              const SizedBox(height: 20),
              if (_mode == 'request') ...[
                Text(
                  'نسيت كلمة المرور؟',
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.bold),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                Text(
                  'أدخل بريدك الإلكتروني ليصلك رمز التحقق فوراً، أو أدخل رقم هاتفك لإرسال طلب تواصل مباشر مع الإدارة.',
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: const Color(0xFF64748B)),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 24),
                TextFormField(
                  controller: _identifierController,
                  decoration: InputDecoration(
                    labelText: 'البريد الإلكتروني أو رقم الهاتف',
                    prefixIcon: const Icon(Icons.alternate_email),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
                const SizedBox(height: 24),
                Obx(
                  () => ElevatedButton(
                    onPressed: _authController.isLoading.value ? null : _submitRequest,
                    child: _authController.isLoading.value
                        ? const SizedBox(
                            height: 22,
                            width: 22,
                            child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5),
                          )
                        : const Text(
                            'متابعة',
                            style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                          ),
                  ),
                ),
              ],
              if (_mode == 'email_otp') ...[
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFF059669).withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFF059669).withValues(alpha: 0.3)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(Icons.mark_email_read_outlined, color: Color(0xFF059669)),
                          SizedBox(width: 8),
                          Text(
                            'تم إرسال رمز التحقق',
                            style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF059669)),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        _maskedEmail != null
                            ? 'تم إرسال رمز التحقق إلى $_maskedEmail'
                            : (_serverMessage ?? 'راجع بريدك الإلكتروني'),
                      ),
                      if (_debugOtp != null && _debugOtp!.isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Text(
                          'رمز التطوير المؤقت: $_debugOtp',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Color(0xFF0F172A)),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 20),
                TextFormField(
                  controller: _otpController,
                  keyboardType: TextInputType.number,
                  decoration: InputDecoration(
                    labelText: 'رمز التحقق (OTP)',
                    prefixIcon: const Icon(Icons.pin_outlined),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
                const SizedBox(height: 16),
                TextFormField(
                  controller: _passwordController,
                  obscureText: _obscurePassword,
                  decoration: InputDecoration(
                    labelText: 'كلمة المرور الجديدة',
                    prefixIcon: const Icon(Icons.lock_outline),
                    suffixIcon: IconButton(
                      icon: Icon(_obscurePassword ? Icons.visibility_off_outlined : Icons.visibility_outlined),
                      onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                    ),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
                const SizedBox(height: 16),
                TextFormField(
                  controller: _confirmPasswordController,
                  obscureText: _obscurePassword,
                  decoration: InputDecoration(
                    labelText: 'تأكيد كلمة المرور الجديدة',
                    prefixIcon: const Icon(Icons.lock_reset_outlined),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
                const SizedBox(height: 24),
                Obx(
                  () => ElevatedButton(
                    onPressed: _authController.isLoading.value ? null : _submitReset,
                    child: _authController.isLoading.value
                        ? const SizedBox(
                            height: 22,
                            width: 22,
                            child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5),
                          )
                        : const Text(
                            'حفظ كلمة المرور الجديدة',
                            style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                          ),
                  ),
                ),
                TextButton(
                  onPressed: () => setState(() => _mode = 'request'),
                  child: const Text('إعادة المحاولة ببريد أو رقم آخر'),
                ),
              ],
              if (_mode == 'admin_manual') ...[
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: Colors.amber.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: Colors.amber.withValues(alpha: 0.45)),
                  ),
                  child: Column(
                    children: [
                      const Icon(Icons.support_agent_rounded, size: 48, color: Color(0xFF059669)),
                      const SizedBox(height: 12),
                      const Text(
                        'تم إرسال طلبك للإدارة بنجاح',
                        style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _serverMessage ??
                            'نظراً لعدم ربط بريد إلكتروني بهذا الحساب، تم تسجيل طلبك لدى الإدارة للتواصل معك ومساعدتك في استعادة الحساب.',
                        textAlign: TextAlign.center,
                        style: const TextStyle(height: 1.5),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 20),
                ElevatedButton.icon(
                  onPressed: _openSupportWhatsApp,
                  icon: const Icon(Icons.chat_outlined, color: Colors.white),
                  label: const Text(
                    'تواصل مع الإدارة عبر واتساب الآن',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                  ),
                ),
                const SizedBox(height: 10),
                OutlinedButton(
                  onPressed: () => Get.back(),
                  child: const Text('العودة لتسجيل الدخول'),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
