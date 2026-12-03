import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Activity,
  CheckCircle,
  XCircle,
  User,
  Star,
  LogIn,
  Store,
  Shield,
  ShieldAlert,
  Search,
  RefreshCw,
  Download,
  Eye,
  X,
  Ban,
  Trash2,
  LogOut,
  AlertTriangle
} from 'lucide-react';
import api from '../api/axios';
import Pagination from '../components/Pagination';
import ConfirmDialog from '../components/ConfirmDialog';
import { exportToCsv } from '../utils/exportCsv';

const Logs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [targetFilter, setTargetFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(false);

  // Feedback banner
  const [feedback, setFeedback] = useState(null);

  // Modals
  const [selectedLog, setSelectedLog] = useState(null);
  const [showBlockedIpsModal, setShowBlockedIpsModal] = useState(false);
  const [blockedIps, setBlockedIps] = useState([]);
  const [manualIp, setManualIp] = useState('');
  const [manualReason, setManualReason] = useState('');

  const [showCleanupConfirm, setShowCleanupConfirm] = useState(false);
  const [cleanupDays, setCleanupDays] = useState(30);

  const detailDialogRef = useRef(null);
  const blockedDialogRef = useRef(null);

  const showFeedback = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const fetchLogs = useCallback(async (page = currentPage) => {
    try {
      setLoading(true);
      const params = { page, limit: 15 };
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (targetFilter !== 'all') params.targetType = targetFilter;
      if (actionFilter !== 'all') params.action = actionFilter;
      if (severityFilter !== 'all') params.severity = severityFilter;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const response = await api.get('/admin/logs', { params });
      const data = response.data.data;

      if (data && typeof data === 'object' && !Array.isArray(data)) {
        setLogs(data.items || data.rows || []);
        setTotalPages(data.totalPages || 1);
        setTotalItems(data.totalItems || 0);
        setCurrentPage(data.currentPage || page);
      } else {
        setLogs(Array.isArray(data) ? data : []);
        setTotalPages(1);
        setTotalItems(Array.isArray(data) ? data.length : 0);
      }
    } catch (error) {
      console.error('Error fetching logs:', error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, searchQuery, targetFilter, actionFilter, severityFilter, startDate, endDate]);

  const fetchBlockedIps = async () => {
    try {
      const res = await api.get('/admin/security/blocked-ips');
      setBlockedIps(res.data?.data || []);
    } catch (error) {
      console.error('Error fetching blocked IPs:', error);
    }
  };

  useEffect(() => {
    fetchLogs(currentPage);
  }, [currentPage, fetchLogs]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchLogs(currentPage);
    }, 15000);
    return () => clearInterval(interval);
  }, [autoRefresh, currentPage, fetchLogs]);

  useEffect(() => {
    const dialog = detailDialogRef.current;
    if (!dialog) return;
    if (selectedLog && !dialog.open) dialog.showModal();
    else if (!selectedLog && dialog.open) dialog.close();
  }, [selectedLog]);

  useEffect(() => {
    const dialog = blockedDialogRef.current;
    if (!dialog) return;
    if (showBlockedIpsModal && !dialog.open) {
      fetchBlockedIps();
      dialog.showModal();
    } else if (!showBlockedIpsModal && dialog.open) {
      dialog.close();
    }
  }, [showBlockedIpsModal]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setTargetFilter('all');
    setActionFilter('all');
    setSeverityFilter('all');
    setStartDate('');
    setEndDate('');
    setCurrentPage(1);
  };

  const handleExportLogs = () => {
    exportToCsv(
      'sellink-audit-logs',
      [
        { label: 'الخطورة', accessor: (l) => l.severity || 'info' },
        { label: 'النشاط', accessor: 'action' },
        { label: 'القسم المستهدف', accessor: 'targetType' },
        { label: 'التفاصيل', accessor: 'details' },
        { label: 'المستخدم', accessor: (l) => l.user?.fullName || 'النظام' },
        { label: 'الهاتف', accessor: (l) => l.user?.phone || '-' },
        { label: 'عنوان IP', accessor: 'ipAddress' },
        { label: 'التاريخ والوقت', accessor: (l) => new Date(l.createdAt).toLocaleString('ar-YE') }
      ],
      logs
    );
  };

  const handleBlockIp = async (ip, reason) => {
    try {
      await api.post('/admin/security/block-ip', { ipAddress: ip, reason });
      showFeedback('success', `تم حظر عنوان الشبكة ${ip} بنجاح.`);
      fetchBlockedIps();
      fetchLogs(currentPage);
      setManualIp('');
      setManualReason('');
    } catch (error) {
      showFeedback('error', error.response?.data?.message || 'تعذر حظر عنوان الـ IP.');
    }
  };

  const handleUnblockIp = async (id) => {
    try {
      await api.delete(`/admin/security/unblock-ip/${id}`);
      showFeedback('success', 'تم فك الحظر عن عنوان الشبكة بنجاح.');
      fetchBlockedIps();
      fetchLogs(currentPage);
    } catch (error) {
      showFeedback('error', error.response?.data?.message || 'تعذر فك الحظر.');
    }
  };

  const handleForceLogout = async (userId, fullName) => {
    try {
      await api.post(`/admin/users/${userId}/force-logout`);
      showFeedback('success', `تم إبطال جميع جلسات "${fullName}" وإجباره على إعادة تسجيل الدخول.`);
      setSelectedLog(null);
      fetchLogs(currentPage);
    } catch (error) {
      showFeedback('error', error.response?.data?.message || 'تعذر إبطال الجلسات.');
    }
  };

  const handleCleanupLogs = async () => {
    try {
      const res = await api.delete(`/admin/logs/cleanup?days=${cleanupDays}`);
      showFeedback('success', res.data?.message || 'تم تنظيف السجلات القديمة بنجاح.');
      setShowCleanupConfirm(false);
      fetchLogs(1);
    } catch (error) {
      showFeedback('error', error.response?.data?.message || 'تعذر تنظيف السجلات.');
      setShowCleanupConfirm(false);
    }
  };

  const getSeverityBadge = (severity) => {
    if (severity === 'critical') return { label: 'حرج', cls: 'badge-danger' };
    if (severity === 'warning') return { label: 'تنبيه', cls: 'badge-warning' };
    return { label: 'عادي', cls: 'badge-success' };
  };

  const getActionStyle = (action) => {
    switch (action) {
      case 'قبول':
      case 'إلغاء حظر':
        return { icon: CheckCircle, color: 'var(--success)' };
      case 'رفض':
      case 'حظر':
      case 'حذف':
      case 'حظر IP':
      case 'إبطال الجلسات':
        return { icon: XCircle, color: 'var(--danger)' };
      case 'محاولة دخول فاشلة':
        return { icon: AlertTriangle, color: 'var(--warning)' };
      case 'تحديث الإعدادات':
      case 'تنظيف السجلات':
        return { icon: ShieldAlert, color: 'var(--danger)' };
      case 'تسجيل حساب جديد':
        return { icon: User, color: 'var(--primary-color)' };
      case 'تسجيل الدخول':
        return { icon: LogIn, color: '#4F46E5' };
      case 'تغيير كلمة المرور':
        return { icon: Shield, color: '#0284c7' };
      case 'إنشاء متجر':
        return { icon: Store, color: '#10B981' };
      case 'تمييز':
      case 'إلغاء تمييز':
        return { icon: Star, color: '#D97706' };
      case 'تفريغ الكاش':
        return { icon: RefreshCw, color: '#0284c7' };
      default:
        return { icon: Activity, color: 'var(--text-muted)' };
    }
  };

  const getTargetLabel = (type) => {
    const map = {
      store: 'المتاجر',
      user: 'المستخدمين',
      product: 'المنتجات',
      order: 'الطلبات',
      system: 'النظام',
      auth: 'المصادقة'
    };
    return map[type] || type || '-';
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: '0 0 4px 0' }}>مركز الرقابة وسجل النشاطات (Audit & Security)</h1>
          <p style={{ margin: 0, fontSize: '14px' }}>مراقبة التغييرات (قبل وبعد)، محاولات الدخول الفاشلة، حظر الـ IP، وإبطال الجلسات</p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '8px 12px', background: 'var(--surface-bg)', border: '1px solid var(--border-color)', borderRadius: '9px', fontSize: '13px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              style={{ width: '15px', height: '15px' }}
            />
            <span>تحديث تلقائي (15ث)</span>
          </label>

          <button type="button" className="btn btn-secondary" onClick={() => setShowBlockedIpsModal(true)}>
            <Ban size={15} />
            عناوين IP المحظورة
          </button>

          <button type="button" className="btn btn-secondary" onClick={() => setShowCleanupConfirm(true)}>
            <Trash2 size={15} />
            تنظيف السجلات
          </button>

          <button type="button" className="btn btn-secondary" onClick={() => fetchLogs(currentPage)}>
            <RefreshCw size={15} />
          </button>

          <button type="button" className="btn btn-primary" onClick={handleExportLogs} disabled={logs.length === 0}>
            <Download size={15} />
            تصدير CSV
          </button>
        </div>
      </div>

      {feedback && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            marginBottom: '16px',
            fontWeight: 600,
            fontSize: '14px',
            background: feedback.type === 'success' ? 'var(--success-soft)' : 'var(--danger-soft)',
            color: feedback.type === 'success' ? 'var(--success)' : 'var(--danger)'
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="glass-card" style={{ marginBottom: '20px', padding: '18px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '12px', alignItems: 'end' }}>
          <div className="input-group" style={{ margin: 0, gridColumn: 'span 2' }}>
            <label>بحث في السجلات</label>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="input-field"
                placeholder="ابحث بالتفاصيل، الاسم، الهاتف، أو IP..."
                style={{ paddingRight: '36px' }}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>

          <div className="input-group" style={{ margin: 0 }}>
            <label>مستوى الخطورة</label>
            <select
              className="input-field"
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">جميع المستويات</option>
              <option value="critical">حرج (Critical)</option>
              <option value="warning">تنبيه (Warning)</option>
              <option value="info">عادي (Info)</option>
            </select>
          </div>

          <div className="input-group" style={{ margin: 0 }}>
            <label>القسم المستهدف</label>
            <select
              className="input-field"
              value={targetFilter}
              onChange={(e) => {
                setTargetFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">جميع الأقسام</option>
              <option value="auth">المصادقة</option>
              <option value="store">المتاجر</option>
              <option value="user">المستخدمين</option>
              <option value="product">المنتجات</option>
              <option value="order">الطلبات</option>
              <option value="system">النظام</option>
            </select>
          </div>

          <div className="input-group" style={{ margin: 0 }}>
            <label>نوع النشاط</label>
            <select
              className="input-field"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">جميع الأنشطة</option>
              <option value="محاولة دخول فاشلة">محاولة دخول فاشلة</option>
              <option value="تحديث الإعدادات">تحديث الإعدادات</option>
              <option value="حظر IP">حظر IP</option>
              <option value="إبطال الجلسات">إبطال الجلسات</option>
              <option value="تسجيل الدخول">تسجيل الدخول</option>
              <option value="قبول">قبول متجر</option>
              <option value="رفض">رفض متجر</option>
              <option value="حظر">حظر مستخدم</option>
              <option value="تفريغ الكاش">تفريغ الكاش</option>
            </select>
          </div>

          <div className="input-group" style={{ margin: 0 }}>
            <label>من تاريخ</label>
            <input
              type="date"
              className="input-field"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          <div className="input-group" style={{ margin: 0 }}>
            <label>إلى تاريخ</label>
            <input
              type="date"
              className="input-field"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          <div>
            <button type="button" className="btn btn-secondary" style={{ width: '100%' }} onClick={handleResetFilters}>
              إعادة تعيين
            </button>
          </div>
        </div>
      </div>

      {/* Logs Table */}
      <div className="glass-card">
        <div className="table-container" tabIndex="0" role="region" aria-label="سجل النشاطات">
          <table>
            <thead>
              <tr>
                <th>الخطورة</th>
                <th>النشاط</th>
                <th>القسم</th>
                <th>التفاصيل</th>
                <th>بواسطة</th>
                <th>عنوان IP</th>
                <th>التاريخ</th>
                <th>تحكم</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    جاري تحميل السجلات...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    لا توجد سجلات نشاط مطابقة للفلاتر المحددة
                  </td>
                </tr>
              ) : logs.map((log) => {
                const style = getActionStyle(log.action);
                const Icon = style.icon;
                const sev = getSeverityBadge(log.severity);
                return (
                  <tr key={log.id}>
                    <td>
                      <span className={`badge ${sev.cls}`}>{sev.label}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: style.color, fontWeight: 700, whiteSpace: 'nowrap' }}>
                        <Icon size={15} />
                        <span>{log.action}</span>
                      </div>
                    </td>
                    <td>
                      <span className="badge" style={{ background: 'var(--surface-alt)', color: 'var(--text-secondary)' }}>
                        {getTargetLabel(log.targetType)}
                      </span>
                    </td>
                    <td style={{ maxWidth: '280px' }}>
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={log.details}>
                        {log.details}
                      </div>
                    </td>
                    <td>
                      {log.user ? (
                        <div>
                          <div style={{ fontWeight: 600 }}>{log.user.fullName}</div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{log.user.phone}</div>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>النظام</span>
                      )}
                    </td>
                    <td>
                      <code style={{ fontSize: '12px', background: 'var(--surface-alt)', padding: '3px 7px', borderRadius: '5px', direction: 'ltr', display: 'inline-block' }}>
                        {log.ipAddress || '---'}
                      </code>
                    </td>
                    <td style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {new Date(log.createdAt).toLocaleString('ar-YE')}
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className="btn btn-secondary"
                        style={{ padding: '6px', minWidth: 'auto' }}
                        title="التفاصيل والتحكم"
                      >
                        <Eye size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* Native <dialog> Log Details + Quick Security Actions + Before/After Diff */}
      <dialog
        ref={detailDialogRef}
        className="enterprise-dialog"
        style={{ maxWidth: '600px' }}
        aria-labelledby="log-detail-title"
        onClose={() => setSelectedLog(null)}
      >
        {selectedLog && (
          <div style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h2 id="log-detail-title" style={{ margin: 0, fontSize: '17px' }}>تفاصيل السجل والتحكم الأمني</h2>
                <span className={`badge ${getSeverityBadge(selectedLog.severity).cls}`}>
                  {getSeverityBadge(selectedLog.severity).label}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="btn btn-secondary"
                style={{ padding: '6px' }}
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px', fontSize: '13.5px' }}>
              <div style={{ background: 'var(--surface-alt)', padding: '10px 12px', borderRadius: '8px' }}>
                <div style={{ color: 'var(--text-muted)', fontSize: '11.5px' }}>النشاط</div>
                <strong>{selectedLog.action}</strong>
              </div>
              <div style={{ background: 'var(--surface-alt)', padding: '10px 12px', borderRadius: '8px' }}>
                <div style={{ color: 'var(--text-muted)', fontSize: '11.5px' }}>القسم / الهدف</div>
                <strong>{getTargetLabel(selectedLog.targetType)} ({selectedLog.targetId || '-'})</strong>
              </div>
              <div style={{ background: 'var(--surface-alt)', padding: '10px 12px', borderRadius: '8px' }}>
                <div style={{ color: 'var(--text-muted)', fontSize: '11.5px' }}>المنفّذ</div>
                <strong>{selectedLog.user ? `${selectedLog.user.fullName} (${selectedLog.user.phone})` : 'النظام'}</strong>
              </div>
              <div style={{ background: 'var(--surface-alt)', padding: '10px 12px', borderRadius: '8px' }}>
                <div style={{ color: 'var(--text-muted)', fontSize: '11.5px' }}>عنوان IP</div>
                <strong dir="ltr">{selectedLog.ipAddress || '---'}</strong>
              </div>
            </div>

            <div style={{ background: 'var(--surface-alt)', padding: '12px 14px', borderRadius: '8px', marginBottom: '16px' }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '4px' }}>التفاصيل</div>
              <p style={{ margin: 0, color: 'var(--text-main)', fontSize: '13.5px', lineHeight: 1.7 }}>{selectedLog.details}</p>
            </div>

            {/* Before / After Diff Table */}
            {selectedLog.metadata?.changes && Array.isArray(selectedLog.metadata.changes) && selectedLog.metadata.changes.length > 0 && (
              <div style={{ marginBottom: '18px' }}>
                <div style={{ fontSize: '12.5px', fontWeight: 700, marginBottom: '8px' }}>التغييرات المسجلة (قبل ⬅️ بعد)</div>
                <div className="table-container" style={{ maxHeight: '180px' }}>
                  <table>
                    <thead>
                      <tr>
                        <th>الحقل</th>
                        <th>القيمة السابقة</th>
                        <th>القيمة الجديدة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedLog.metadata.changes.map((c, i) => (
                        <tr key={i}>
                          <td style={{ fontWeight: 600 }}>{c.field}</td>
                          <td style={{ color: 'var(--danger)' }}>{String(c.oldValue ?? '---')}</td>
                          <td style={{ color: 'var(--success)', fontWeight: 600 }}>{String(c.newValue ?? '---')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Quick Security Actions */}
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', paddingTop: '12px', borderTop: '1px solid var(--border-color)' }}>
              {selectedLog.ipAddress && (
                <button
                  type="button"
                  className="btn btn-ghost-danger"
                  onClick={() => handleBlockIp(selectedLog.ipAddress, `حظر من سجل: ${selectedLog.action}`)}
                >
                  <Ban size={15} />
                  حظر عنوان IP ({selectedLog.ipAddress})
                </button>
              )}
              {selectedLog.user?.id && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => handleForceLogout(selectedLog.user.id, selectedLog.user.fullName)}
                >
                  <LogOut size={15} />
                  إبطال جلسات المستخدم (طرد فوري)
                </button>
              )}
            </div>
          </div>
        )}
      </dialog>

      {/* Blocked IPs Manager Dialog */}
      <dialog
        ref={blockedDialogRef}
        className="enterprise-dialog"
        style={{ maxWidth: '580px' }}
        aria-labelledby="blocked-ips-title"
        onClose={() => setShowBlockedIpsModal(false)}
      >
        <div style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
            <h2 id="blocked-ips-title" style={{ margin: 0, fontSize: '17px' }}>إدارة عناوين IP المحظورة</h2>
            <button type="button" onClick={() => setShowBlockedIpsModal(false)} className="btn btn-secondary" style={{ padding: '6px' }}>
              <X size={16} />
            </button>
          </div>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="input-field"
              style={{ flex: 1, minWidth: '160px' }}
              placeholder="عنوان IP (مثال: 192.168.1.50)"
              dir="ltr"
              value={manualIp}
              onChange={(e) => setManualIp(e.target.value)}
            />
            <input
              type="text"
              className="input-field"
              style={{ flex: 1, minWidth: '160px' }}
              placeholder="سبب الحظر..."
              value={manualReason}
              onChange={(e) => setManualReason(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => handleBlockIp(manualIp, manualReason)}
              disabled={!manualIp.trim()}
            >
              حظر
            </button>
          </div>

          <div className="table-container" style={{ maxHeight: '260px' }}>
            <table>
              <thead>
                <tr>
                  <th>عنوان IP</th>
                  <th>السبب</th>
                  <th>إجراء</th>
                </tr>
              </thead>
              <tbody>
                {blockedIps.length === 0 ? (
                  <tr>
                    <td colSpan="3" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px' }}>
                      لا توجد عناوين IP محظورة حالياً
                    </td>
                  </tr>
                ) : blockedIps.map((item) => (
                  <tr key={item.id}>
                    <td dir="ltr" style={{ fontWeight: 700 }}>{item.ipAddress}</td>
                    <td>{item.reason}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '5px 10px', fontSize: '12px' }}
                        onClick={() => handleUnblockIp(item.id)}
                      >
                        فك الحظر
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </dialog>

      {/* Cleanup Old Logs Confirm Dialog */}
      <ConfirmDialog
        open={showCleanupConfirm}
        title="تنظيف وأرشفة السجلات القديمة"
        message={
          <div>
            <p style={{ marginBottom: '12px' }}>اختر المدة الزمنية لحذف السجلات الأقدم منها للحفاظ على سرعة قاعدة البيانات:</p>
            <select
              className="input-field"
              value={cleanupDays}
              onChange={(e) => setCleanupDays(Number(e.target.value))}
            >
              <option value={30}>أقدم من 30 يوماً</option>
              <option value={60}>أقدم من 60 يوماً</option>
              <option value={90}>أقدم من 90 يوماً</option>
            </select>
          </div>
        }
        confirmLabel="حذف السجلات القديمة"
        cancelLabel="إلغاء"
        variant="danger"
        onConfirm={handleCleanupLogs}
        onCancel={() => setShowCleanupConfirm(false)}
      />
    </div>
  );
};

export default Logs;
