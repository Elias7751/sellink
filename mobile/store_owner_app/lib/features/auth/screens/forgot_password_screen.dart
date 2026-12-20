import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:url_launcher/url_launcher.dart';
import '../controllers/auth_controller.dart';
import '../../../core/theme/app_theme.dart';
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

  String _mode = 'request';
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
    final otp = _otpController.text.trim();
    final pass = _passwordController.text;
    final confirm = _confirmPasswordController.text;
    if (otp.length < 4) {
      Get.snackbar('تنبيه', 'يرجى إدخال رمز التحقق');
      return;
    }
    if (pass.length < 6) {
      Get.snackbar('تنبيه', 'كلمة المرور يجب أن لا تقل عن 6 أحرف');
      return;
    }
    if (pass != confirm) {
      Get.snackbar('تنبيه', 'كلمتا المرور غير متطابقتين');
      return;
    }
    final ok = await _authController.resetPasswordWithOtp(
      identifier: _identifierController.text.trim(),
      otp: otp,
      newPassword: pass,
    );
    if (ok && mounted) Get.back();
  }

  Future<void> _openSupportWhatsApp() async {
    final raw = (_supportPhone ?? '777777777').replaceAll(RegExp(r'\D'), '');
    final intlPhone = raw.startsWith('967') ? raw : '967$raw';
    final msg = Uri.encodeComponent(
      'مرحباً إدارة Sellink، أطلب استعادة كلمة المرور لحساب التاجر (${_identifierController.text.trim()}).',
    );
    final uri = Uri.parse('https://wa.me/$intlPhone?text=$msg');
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      Get.snackbar('تنبيه', 'تعذر فتح تطبيق واتساب، يرجى التواصل على $_supportPhone');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('استعادة كلمة مرور التاجر')),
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
                const Text(
                  'أدخل بريدك الإلكتروني لاستلام رمز التحقق فوراً، أو رقم هاتفك لإرسال طلب تواصل مباشر مع الإدارة.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: AppTheme.textMuted),
                ),
                const SizedBox(height: 24),
                TextFormField(
                  controller: _identifierController,
                  decoration: const InputDecoration(
                    labelText: 'البريد الإلكتروني أو رقم الهاتف',
                    prefixIcon: Icon(Icons.alternate_email),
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
                        : const Text('متابعة'),
                  ),
                ),
              ],
              if (_mode == 'email_otp') ...[
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: AppTheme.primaryCyan.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppTheme.primaryCyan.withValues(alpha: 0.35)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'تم إرسال رمز التحقق',
                        style: TextStyle(fontWeight: FontWeight.bold, color: AppTheme.primaryCyan),
                      ),
                      const SizedBox(height: 4),
                      Text(_maskedEmail != null ? 'تم الإرسال إلى $_maskedEmail' : (_serverMessage ?? '')),
                      if (_debugOtp != null && _debugOtp!.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.only(top: 6),
                          child: Text(
                            'رمز التطوير المؤقت: $_debugOtp',
                            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 18),
                TextFormField(
                  controller: _otpController,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'رمز التحقق (OTP)',
                    prefixIcon: Icon(Icons.pin_outlined),
                  ),
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _passwordController,
                  obscureText: _obscurePassword,
                  decoration: InputDecoration(
                    labelText: 'كلمة المرور الجديدة',
                    prefixIcon: const Icon(Icons.lock_outline),
                    suffixIcon: IconButton(
                      icon: Icon(_obscurePassword ? Icons.visibility_off : Icons.visibility),
                      onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _confirmPasswordController,
                  obscureText: _obscurePassword,
                  decoration: const InputDecoration(
                    labelText: 'تأكيد كلمة المرور الجديدة',
                    prefixIcon: Icon(Icons.lock_reset_outlined),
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
                        : const Text('حفظ كلمة المرور الجديدة'),
                  ),
                ),
              ],
              if (_mode == 'admin_manual') ...[
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: Colors.amber.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: Colors.amber.withValues(alpha: 0.4)),
                  ),
                  child: Column(
                    children: [
                      const Icon(Icons.support_agent_rounded, size: 48, color: AppTheme.primaryCyan),
                      const SizedBox(height: 12),
                      const Text(
                        'تم إرسال طلبك للإدارة بنجاح',
                        style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _serverMessage ?? 'سيتم التواصل معك من قبل الإدارة أو يمكنك مراسلتهم مباشرة عبر واتساب.',
                        textAlign: TextAlign.center,
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 20),
                ElevatedButton.icon(
                  onPressed: _openSupportWhatsApp,
                  icon: const Icon(Icons.chat_outlined, color: Colors.white),
                  label: const Text('تواصل مع الإدارة عبر واتساب'),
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
