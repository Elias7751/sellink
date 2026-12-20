import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:geolocator/geolocator.dart';
import 'package:get/get.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../controllers/cart_controller.dart';
import '../../../core/network/api_client.dart';
import '../../../core/utils/receipt_upload_helper.dart';
import '../../../core/widgets/category_image.dart';
import '../../../core/widgets/sellink_feedback.dart';

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  static const String _savedAddressesKey = 'customer_saved_addresses_v1';

  final ApiClient _apiClient = ApiClient();
  final CartController cartController = Get.put(CartController(), permanent: true);

  final TextEditingController detailsController = TextEditingController();
  final TextEditingController addressLabelController = TextEditingController(text: 'المنزل');
  final TextEditingController notesController = TextEditingController();
  final TextEditingController googleMapsController = TextEditingController();
  final TextEditingController transferRefController = TextEditingController();

  List<dynamic> _cities = [];
  List<dynamic> _areas = [];
  List<Map<String, dynamic>> _savedAddresses = [];

  bool _isLoadingCities = false;
  bool _isFetchingLocation = false;
  bool _saveAddressForFuture = true;

  String? _selectedCityId;
  String? _selectedAreaId;
  String? _selectedCityName;
  String? _selectedAreaName;
  double _baseStoreDeliveryFee = 0.0;
  double _deliveryFee = 0.0;
  double _freeDeliveryThreshold = 0.0;
  double? _lat;
  double? _lng;

  String _paymentMethod = 'cash_on_delivery'; // 'cash_on_delivery' | 'whatsapp_transfer'
  List<Map<String, dynamic>> _paymentMethods = [];
  bool _codEnabled = true;
  String? _selectedWalletId;
  String _selectedWalletName = '';
  Uint8List? _receiptBytes;
  bool _isUploadingReceipt = false;

  List<Map<String, dynamic>> get _electronicMethods => _paymentMethods
      .where((m) => m['type'] == 'wallet' || m['type'] == 'bank_transfer')
      .toList();

  Map<String, dynamic>? get _selectedWalletObj {
    final list = _electronicMethods;
    if (list.isEmpty) return null;
    if (_selectedWalletId != null) {
      final match = list.where((m) => m['id']?.toString() == _selectedWalletId);
      if (match.isNotEmpty) return match.first;
    }
    return list.first;
  }

  @override
  void initState() {
    super.initState();
    _loadSavedAddresses();
    _fetchCities();
    _fetchStoreDetails();
    _fetchPaymentMethods();
  }

  @override
  void dispose() {
    detailsController.dispose();
    addressLabelController.dispose();
    notesController.dispose();
    googleMapsController.dispose();
    transferRefController.dispose();
    super.dispose();
  }

  Future<void> _loadSavedAddresses() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_savedAddressesKey);
    if (raw == null || raw.isEmpty) return;
    try {
      final decoded = jsonDecode(raw);
      if (decoded is List && mounted) {
        setState(() {
          _savedAddresses = decoded
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList();
        });
      }
    } catch (_) {}
  }

  Future<void> _saveCurrentAddress() async {
    if (_selectedCityName == null || _selectedAreaName == null) return;
    final label = addressLabelController.text.trim().isEmpty
        ? _selectedAreaName!
        : addressLabelController.text.trim();

    final entry = <String, dynamic>{
      'id': DateTime.now().millisecondsSinceEpoch.toString(),
      'label': label,
      'cityId': _selectedCityId,
      'cityName': _selectedCityName,
      'areaId': _selectedAreaId,
      'areaName': _selectedAreaName,
      'details': detailsController.text.trim(),
      'googleMapsLink': googleMapsController.text.trim(),
      'lat': _lat,
      'lng': _lng,
    };

    final updated = List<Map<String, dynamic>>.from(_savedAddresses)
      ..removeWhere((item) =>
          item['label'] == label &&
          item['cityId'] == _selectedCityId &&
          item['areaId'] == _selectedAreaId)
      ..insert(0, entry);

    if (updated.length > 5) {
      updated.removeRange(5, updated.length);
    }

    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_savedAddressesKey, jsonEncode(updated));
    if (mounted) {
      setState(() {
        _savedAddresses = updated;
      });
    }
  }

  Future<void> _deleteSavedAddress(String id) async {
    final updated = _savedAddresses.where((a) => a['id'] != id).toList();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_savedAddressesKey, jsonEncode(updated));
    if (mounted) {
      setState(() {
        _savedAddresses = updated;
      });
    }
  }

  void _applySavedAddress(Map<String, dynamic> addr) {
    final cityId = addr['cityId']?.toString();
    final areaId = addr['areaId']?.toString();

    setState(() {
      _selectedCityId = cityId;
      _selectedCityName = addr['cityName']?.toString();
      if (cityId != null && _cities.isNotEmpty) {
        final match = _cities.where((c) => c['id'].toString() == cityId);
        _areas = match.isNotEmpty ? (match.first['areas'] ?? []) : [];
      }
      _selectedAreaId = areaId;
      _selectedAreaName = addr['areaName']?.toString();
      detailsController.text = addr['details']?.toString() ?? '';
      googleMapsController.text = addr['googleMapsLink']?.toString() ?? '';
      _lat = double.tryParse(addr['lat']?.toString() ?? '');
      _lng = double.tryParse(addr['lng']?.toString() ?? '');
      _recalculateAreaDeliveryFee(areaId);
    });
  }

  Future<void> _fetchCities() async {
    setState(() => _isLoadingCities = true);
    try {
      final response = await _apiClient.get('/cities');
      if (response.statusCode == 200) {
        var responseData = response.data;
        if (responseData is String) {
          responseData = jsonDecode(responseData);
        }
        if (mounted) {
          setState(() {
            _cities = responseData['data'] ?? [];
            if (_selectedCityId != null) {
              final match = _cities.where((c) => c['id'].toString() == _selectedCityId);
              if (match.isNotEmpty) {
                _areas = match.first['areas'] ?? [];
              }
            }
          });
        }
      }
    } catch (_) {
      SellinkFeedback.toastError('خطأ', 'فشل تحميل قائمة المدن');
    } finally {
      if (mounted) setState(() => _isLoadingCities = false);
    }
  }

  Future<void> _fetchPaymentMethods() async {
    try {
      final response = await _apiClient.get('/payment-methods');
      if (response.statusCode == 200) {
        var responseData = response.data;
        if (responseData is String) {
          responseData = jsonDecode(responseData);
        }
        final raw = responseData['data'] ?? [];
        if (raw is List && mounted) {
          final parsed = raw
              .whereType<Map>()
              .map((m) => Map<String, dynamic>.from(m))
              .toList();
          final hasCod = parsed.any((m) => m['type'] == 'cash_on_delivery');
          final electronic = parsed
              .where((m) => m['type'] == 'wallet' || m['type'] == 'bank_transfer')
              .toList();
          setState(() {
            _paymentMethods = parsed;
            _codEnabled = parsed.isEmpty ? true : hasCod;
            if (electronic.isNotEmpty) {
              _selectedWalletId = electronic.first['id']?.toString();
              _selectedWalletName = electronic.first['nameAr']?.toString() ?? '';
            }
            if (!_codEnabled && electronic.isNotEmpty) {
              _paymentMethod = 'whatsapp_transfer';
            }
          });
        }
      }
    } catch (e) {
      debugPrint('Error fetching payment methods: $e');
    }
  }

  Future<void> _fetchStoreDetails() async {
    final storeId = cartController.currentStoreId.value;
    if (storeId.isEmpty) return;

    try {
      final response = await _apiClient.get('/stores', queryParameters: {'id': storeId});
      if (response.statusCode == 200) {
        var responseData = response.data;
        if (responseData is String) {
          responseData = jsonDecode(responseData);
        }
        final storesList = responseData['data'] ?? [];
        if (storesList is List && storesList.isNotEmpty && mounted) {
          final store = storesList[0];
          setState(() {
            _baseStoreDeliveryFee = double.tryParse(store['deliveryFee']?.toString() ?? '0') ?? 0.0;
            _freeDeliveryThreshold =
                double.tryParse(store['freeDeliveryThreshold']?.toString() ?? '0') ?? 0.0;
            _deliveryFee = _baseStoreDeliveryFee;
          });
        }
      }
    } catch (e) {
      debugPrint('Error fetching store details: $e');
    }
  }

  void _recalculateAreaDeliveryFee(String? areaId) {
    if (areaId == null) {
      _deliveryFee = _baseStoreDeliveryFee;
      return;
    }
    final match = _areas.where((a) => a['id'].toString() == areaId);
    if (match.isNotEmpty) {
      final areaFee = double.tryParse(match.first['deliveryFee']?.toString() ?? '');
      _deliveryFee = areaFee ?? _baseStoreDeliveryFee;
    } else {
      _deliveryFee = _baseStoreDeliveryFee;
    }
  }

  void _onCityChanged(String? cityId) {
    setState(() {
      _selectedCityId = cityId;
      _selectedAreaId = null;
      _selectedAreaName = null;
      _deliveryFee = _baseStoreDeliveryFee;

      if (cityId != null) {
        final city = _cities.firstWhere((c) => c['id'].toString() == cityId);
        _selectedCityName = city['nameAr'];
        _areas = city['areas'] ?? [];
      } else {
        _selectedCityName = null;
        _areas = [];
      }
    });
  }

  void _onAreaChanged(String? areaId) {
    setState(() {
      _selectedAreaId = areaId;
      if (areaId != null) {
        final area = _areas.firstWhere((a) => a['id'].toString() == areaId);
        _selectedAreaName = area['nameAr'];
        _recalculateAreaDeliveryFee(areaId);
      } else {
        _selectedAreaName = null;
        _deliveryFee = _baseStoreDeliveryFee;
      }
    });
  }

  Future<void> _detectCurrentLocation() async {
    setState(() => _isFetchingLocation = true);
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        SellinkFeedback.toastWarning(
          'خدمة الموقع متوقفة',
          'يرجى تفعيل GPS على جهازك ثم المحاولة مجدداً',
        );
        await Geolocator.openLocationSettings();
        return;
      }

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
        if (permission == LocationPermission.denied) {
          SellinkFeedback.toastWarning(
            'صلاحية الموقع مرفوضة',
            'يرجى السماح للتطبيق بالوصول إلى الموقع لتحديد إحداثياتك',
          );
          return;
        }
      }

      if (permission == LocationPermission.deniedForever) {
        SellinkFeedback.toastWarning(
          'صلاحية الموقع محظورة',
          'افتح إعدادات التطبيق واسمح بصلاحية الموقع ثم أعد المحاولة',
        );
        await Geolocator.openAppSettings();
        return;
      }

      Position? pos;
      try {
        pos = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(
            accuracy: LocationAccuracy.high,
            timeLimit: Duration(seconds: 15),
          ),
        );
      } catch (_) {
        pos = await Geolocator.getLastKnownPosition();
      }

      if (pos == null) {
        SellinkFeedback.toastError(
          'تعذر التحديد',
          'لم نتمكن من التقاط إشارة GPS حالياً، يمكنك لصق رابط خرائط جوجل يدوياً',
        );
        return;
      }

      if (!mounted) return;
      setState(() {
        _lat = pos!.latitude;
        _lng = pos.longitude;
        googleMapsController.text =
            'https://maps.google.com/?q=${pos.latitude.toStringAsFixed(6)},${pos.longitude.toStringAsFixed(6)}';
      });
      await SellinkFeedback.successPopup(
        title: 'تم تحديد موقعك بنجاح',
        message: 'تم إرفاق إحداثيات موقعك لتسهيل وصول المندوب إليك.',
        autoCloseAfter: const Duration(seconds: 2),
      );
    } catch (_) {
      SellinkFeedback.toastError(
        'تعذر التحديد',
        'لم نتمكن من تحديد الموقع تلقائياً، يمكنك لصق الرابط يدوياً',
      );
    } finally {
      if (mounted) setState(() => _isFetchingLocation = false);
    }
  }

  Future<void> _submitOrder() async {
    if (_selectedCityName == null || _selectedAreaName == null) {
      SellinkFeedback.toastWarning('تنبيه', 'يرجى اختيار المدينة والمنطقة');
      return;
    }

    if (_saveAddressForFuture) {
      await _saveCurrentAddress();
    }

    final address = <String, dynamic>{
      'city': _selectedCityName,
      'cityId': _selectedCityId,
      'area': _selectedAreaName,
      'areaId': _selectedAreaId,
      'details': detailsController.text.trim(),
      'googleMapsLink': googleMapsController.text.trim(),
      if (_lat != null && _lng != null) 'lat': _lat,
      if (_lat != null && _lng != null) 'lng': _lng,
    };

    var combinedNotes = notesController.text.trim();
    String? walletId;
    String? walletLabel;
    String? ref;
    String? receiptUrl;

    if (_paymentMethod == 'whatsapp_transfer') {
      ref = transferRefController.text.trim();
      final walletObj = _selectedWalletObj;
      walletId = walletObj?['id']?.toString() ?? _selectedWalletId;
      walletLabel = walletObj?['nameAr']?.toString() ??
          (_selectedWalletName.isNotEmpty ? _selectedWalletName : 'تحويل إلكتروني');
      final transferNote = ref.isNotEmpty
          ? 'الدفع: تحويل عبر $walletLabel (مرجع: $ref)'
          : 'الدفع: تحويل إلكتروني عبر $walletLabel';
      combinedNotes = combinedNotes.isEmpty ? transferNote : '$transferNote | $combinedNotes';

      if (_receiptBytes != null) {
        setState(() => _isUploadingReceipt = true);
        receiptUrl = await uploadReceiptBytes(_apiClient, _receiptBytes!);
        if (mounted) setState(() => _isUploadingReceipt = false);
      }
    }

    await cartController.checkout(
      address,
      _paymentMethod,
      combinedNotes,
      paymentMethodId: walletId,
      paymentMethodName: walletLabel,
      paymentReceiptUrl: receiptUrl,
      paymentReference: ref,
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Scaffold(
      appBar: AppBar(title: const Text('إتمام الطلب'), centerTitle: true),
      body: _isLoadingCities
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF059669)))
          : SingleChildScrollView(
              padding: const EdgeInsets.all(16.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (_savedAddresses.isNotEmpty) ...[
                    const Text(
                      'العناوين المحفوظة',
                      style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 8),
                    SizedBox(
                      height: 44,
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount: _savedAddresses.length,
                        separatorBuilder: (_, __) => const SizedBox(width: 8),
                        itemBuilder: (context, index) {
                          final addr = _savedAddresses[index];
                          return InputChip(
                            avatar: const Icon(Icons.bookmark_outline, size: 16, color: Color(0xFF059669)),
                            label: Text('${addr['label']} (${addr['areaName'] ?? ''})'),
                            onPressed: () => _applySavedAddress(addr),
                            onDeleted: () => _deleteSavedAddress(addr['id'].toString()),
                          );
                        },
                      ),
                    ),
                    const SizedBox(height: 18),
                  ],

                  const Text(
                    'عنوان التوصيل',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    decoration: InputDecoration(
                      labelText: 'المدينة',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    initialValue: _cities.any((c) => c['id'].toString() == _selectedCityId)
                        ? _selectedCityId
                        : null,
                    items: _cities.map((city) {
                      return DropdownMenuItem(
                        value: city['id'].toString(),
                        child: Text(city['nameAr'] ?? ''),
                      );
                    }).toList(),
                    onChanged: _onCityChanged,
                  ),
                  const SizedBox(height: 14),
                  DropdownButtonFormField<String>(
                    decoration: InputDecoration(
                      labelText: 'المنطقة / الحي',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    initialValue: _areas.any((a) => a['id'].toString() == _selectedAreaId)
                        ? _selectedAreaId
                        : null,
                    items: _areas.map((area) {
                      return DropdownMenuItem(
                        value: area['id'].toString(),
                        child: Text(area['nameAr'] ?? ''),
                      );
                    }).toList(),
                    onChanged: _onAreaChanged,
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: detailsController,
                    decoration: InputDecoration(
                      labelText: 'تفاصيل العنوان (الشارع / المعلم القريب)',
                      prefixIcon: const Icon(Icons.home_outlined),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                  const SizedBox(height: 18),

                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Expanded(
                        child: Text(
                          'موقعك على الخريطة (اختياري)',
                          style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                        ),
                      ),
                      TextButton.icon(
                        onPressed: _isFetchingLocation ? null : _detectCurrentLocation,
                        icon: _isFetchingLocation
                            ? const SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(strokeWidth: 2),
                              )
                            : const Icon(Icons.my_location, size: 18),
                        label: const Text('تحديد موقعي (GPS)'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  TextFormField(
                    controller: googleMapsController,
                    decoration: InputDecoration(
                      hintText: 'رابط خرائط جوجل أو سيتم تعبئته تلقائياً عبر GPS',
                      prefixIcon: const Icon(Icons.location_on, color: Colors.red),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                  const SizedBox(height: 10),

                  CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    value: _saveAddressForFuture,
                    activeColor: const Color(0xFF059669),
                    title: const Text('حفظ هذا العنوان للطلبات القادمة'),
                    onChanged: (v) => setState(() => _saveAddressForFuture = v ?? true),
                  ),
                  if (_saveAddressForFuture) ...[
                    TextFormField(
                      controller: addressLabelController,
                      decoration: InputDecoration(
                        labelText: 'اسم العنوان (مثل: المنزل، العمل)',
                        prefixIcon: const Icon(Icons.label_outline),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                    ),
                    const SizedBox(height: 14),
                  ],

                  const Divider(height: 28),
                  const Text(
                    'طريقة الدفع',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 10),
                  if (_codEnabled) ...[
                    _buildPaymentOption(
                      value: 'cash_on_delivery',
                      title: 'الدفع عند الاستلام',
                      subtitle: 'ادفع نقداً عند استلام الطلب من المندوب',
                      icon: Icons.payments_outlined,
                    ),
                    const SizedBox(height: 10),
                  ],
                  if (_electronicMethods.isNotEmpty || _paymentMethods.isEmpty)
                    _buildPaymentOption(
                      value: 'whatsapp_transfer',
                      title: 'تحويل إلكتروني / محفظة محلية',
                      subtitle: _electronicMethods.isNotEmpty
                          ? _electronicMethods.map((e) => e['nameAr']).join('، ')
                          : 'محفظة إلكترونية أو حوالة بنكية',
                      icon: Icons.account_balance_wallet_outlined,
                    ),
                  if (_paymentMethod == 'whatsapp_transfer') ...[
                    const SizedBox(height: 12),
                    if (_electronicMethods.isNotEmpty) ...[
                      DropdownButtonFormField<String>(
                        initialValue: _selectedWalletObj?['id']?.toString(),
                        decoration: InputDecoration(
                          labelText: 'اختر المحفظة أو البنك',
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                        items: _electronicMethods
                            .map((w) => DropdownMenuItem<String>(
                                  value: w['id']?.toString(),
                                  child: Row(
                                    children: [
                                      if (w['logo'] != null && w['logo'].toString().isNotEmpty) ...[
                                        CategoryImage(
                                          imageUrl: w['logo']?.toString(),
                                          width: 24,
                                          height: 24,
                                          borderRadius: 6,
                                          fallbackIconSize: 14,
                                        ),
                                        const SizedBox(width: 8),
                                      ],
                                      Text(w['nameAr']?.toString() ?? 'محفظة'),
                                    ],
                                  ),
                                ))
                            .toList(),
                        onChanged: (val) {
                          if (val == null) return;
                          final picked = _electronicMethods.firstWhere(
                            (m) => m['id']?.toString() == val,
                            orElse: () => {},
                          );
                          setState(() {
                            _selectedWalletId = val;
                            _selectedWalletName = picked['nameAr']?.toString() ?? '';
                          });
                        },
                      ),
                      if (_selectedWalletObj != null &&
                          ((_selectedWalletObj!['accountNumber']?.toString().isNotEmpty ?? false) ||
                              (_selectedWalletObj!['accountName']?.toString().isNotEmpty ?? false) ||
                              (_selectedWalletObj!['instructions']?.toString().isNotEmpty ?? false))) ...[
                        const SizedBox(height: 10),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: const Color(0xFF059669).withValues(alpha: 0.08),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: const Color(0xFF059669).withValues(alpha: 0.3),
                            ),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (_selectedWalletObj!['accountName'] != null &&
                                  _selectedWalletObj!['accountName'].toString().isNotEmpty)
                                Text(
                                  'اسم الحساب: ${_selectedWalletObj!['accountName']}',
                                  style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                                ),
                              if (_selectedWalletObj!['accountNumber'] != null &&
                                  _selectedWalletObj!['accountNumber'].toString().isNotEmpty) ...[
                                const SizedBox(height: 6),
                                Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        'رقم الحساب/المحفظة: ${_selectedWalletObj!['accountNumber']}',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.bold,
                                          fontSize: 13.5,
                                          color: Color(0xFF059669),
                                        ),
                                      ),
                                    ),
                                    TextButton.icon(
                                      onPressed: () async {
                                        await Clipboard.setData(
                                          ClipboardData(
                                            text: _selectedWalletObj!['accountNumber'].toString(),
                                          ),
                                        );
                                        SellinkFeedback.toastSuccess(
                                          'تم النسخ',
                                          'تم نسخ رقم الحساب للحافظة',
                                        );
                                      },
                                      icon: const Icon(Icons.copy, size: 15),
                                      label: const Text('نسخ'),
                                    ),
                                  ],
                                ),
                              ],
                              if (_selectedWalletObj!['instructions'] != null &&
                                  _selectedWalletObj!['instructions'].toString().isNotEmpty) ...[
                                const SizedBox(height: 4),
                                Text(
                                  _selectedWalletObj!['instructions'].toString(),
                                  style: const TextStyle(fontSize: 12, color: Color(0xFF475569)),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ],
                    ],
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: transferRefController,
                      decoration: InputDecoration(
                        labelText: 'رقم الحوالة / المرجع (اختياري)',
                        prefixIcon: const Icon(Icons.receipt_outlined),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                    ),
                    const SizedBox(height: 12),
                    InkWell(
                      onTap: () async {
                        final picked = await pickReceiptImageBytes();
                        if (picked != null && mounted) {
                          setState(() => _receiptBytes = picked);
                        }
                      },
                      borderRadius: BorderRadius.circular(12),
                      child: Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: _receiptBytes != null
                                ? const Color(0xFF059669)
                                : const Color(0xFFCBD5E1),
                          ),
                          color: _receiptBytes != null
                              ? const Color(0xFF059669).withValues(alpha: 0.06)
                              : null,
                        ),
                        child: _receiptBytes != null
                            ? Row(
                                children: [
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(8),
                                    child: Image.memory(
                                      _receiptBytes!,
                                      width: 54,
                                      height: 54,
                                      fit: BoxFit.cover,
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  const Expanded(
                                    child: Text(
                                      'تم إرفاق صورة الإيصال (اضغط للتغيير)',
                                      style: TextStyle(
                                        fontWeight: FontWeight.w600,
                                        color: Color(0xFF059669),
                                      ),
                                    ),
                                  ),
                                  IconButton(
                                    icon: const Icon(Icons.close, color: Colors.red),
                                    onPressed: () => setState(() => _receiptBytes = null),
                                  ),
                                ],
                              )
                            : const Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Icon(Icons.add_photo_alternate_outlined, color: Color(0xFF059669)),
                                  SizedBox(width: 8),
                                  Text(
                                    'إرفاق صورة إيصال التحويل (اختياري)',
                                    style: TextStyle(
                                      fontWeight: FontWeight.w600,
                                      color: Color(0xFF059669),
                                    ),
                                  ),
                                ],
                              ),
                      ),
                    ),
                  ],

                  const SizedBox(height: 20),
                  const Text(
                    'ملاحظات إضافية (اختياري)',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: notesController,
                    maxLines: 3,
                    decoration: InputDecoration(
                      hintText: 'أضف أي ملاحظات حول الطلب أو التوصيل...',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                  const SizedBox(height: 24),

                  Obx(() {
                    final subTotal = cartController.subTotal;
                    final discount = cartController.discountAmount.value;
                    final effectiveDelivery = (_freeDeliveryThreshold > 0 && subTotal >= _freeDeliveryThreshold)
                        ? 0.0
                        : _deliveryFee;
                    final total = (subTotal + effectiveDelivery - discount).clamp(0.0, double.infinity);

                    return Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: isDark ? const Color(0xFF1E293B) : Colors.grey[100],
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Column(
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const Text('المجموع الفرعي'),
                              Text('$subTotal ريال', style: const TextStyle(fontWeight: FontWeight.bold)),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const Text('رسوم التوصيل'),
                              Text(
                                effectiveDelivery == 0 && _freeDeliveryThreshold > 0 && subTotal >= _freeDeliveryThreshold
                                    ? 'مجاني'
                                    : '$effectiveDelivery ريال',
                                style: TextStyle(
                                  fontWeight: FontWeight.bold,
                                  color: effectiveDelivery == 0 ? const Color(0xFF059669) : null,
                                ),
                              ),
                            ],
                          ),
                          if (cartController.isCouponApplied.value) ...[
                            const SizedBox(height: 8),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  'الخصم (كوبون ${cartController.couponCode.value})',
                                  style: const TextStyle(color: Colors.green),
                                ),
                                Text(
                                  '-$discount ريال',
                                  style: const TextStyle(fontWeight: FontWeight.bold, color: Colors.green),
                                ),
                              ],
                            ),
                          ],
                          const Divider(height: 24),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const Text(
                                'الإجمالي',
                                style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                              ),
                              Text(
                                '$total ريال',
                                style: const TextStyle(
                                  fontSize: 18,
                                  fontWeight: FontWeight.bold,
                                  color: Color(0xFF059669),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    );
                  }),
                ],
              ),
            ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16.0),
          child: Obx(
            () => ElevatedButton(
              onPressed: (cartController.isLoading.value || _isUploadingReceipt)
                  ? null
                  : _submitOrder,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF059669),
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              ),
              child: (cartController.isLoading.value || _isUploadingReceipt)
                  ? const SizedBox(
                      height: 22,
                      width: 22,
                      child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5),
                    )
                  : const Text(
                      'تأكيد الطلب عبر واتساب',
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                    ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildPaymentOption({
    required String value,
    required String title,
    required String subtitle,
    required IconData icon,
  }) {
    final selected = _paymentMethod == value;
    return InkWell(
      onTap: () => setState(() => _paymentMethod = value),
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: selected ? const Color(0xFF059669) : const Color(0xFFCBD5E1),
            width: selected ? 1.8 : 1,
          ),
          color: selected ? const Color(0xFF059669).withValues(alpha: 0.08) : null,
        ),
        child: Row(
          children: [
            Icon(icon, color: selected ? const Color(0xFF059669) : Colors.grey),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 2),
                  Text(subtitle, style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                ],
              ),
            ),
            Icon(
              selected ? Icons.radio_button_checked : Icons.radio_button_off,
              color: selected ? const Color(0xFF059669) : Colors.grey,
            ),
          ],
        ),
      ),
    );
  }
}
