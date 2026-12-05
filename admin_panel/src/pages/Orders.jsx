import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Eye, CheckCircle, XCircle, Receipt, X } from 'lucide-react';
import api from '../api/axios';
import Pagination from '../components/Pagination';
import ConfirmModal from '../components/ConfirmModal';
import { resolveMediaUrl } from '../utils/imageUpload';
import { getAdminSocket } from '../utils/realtime';

const PAYMENT_STATUS_META = {
  unpaid: { label: 'غير مدفوع / استلام', className: 'badge' },
  pending_verification: { label: 'بانتظار التأكيد', className: 'badge badge-warning' },
  verified: { label: 'مؤكد الدفع', className: 'badge badge-success' },
  rejected: { label: 'مرفوض', className: 'badge badge-danger' }
};

const Orders = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState(() => searchParams.get('paymentStatus') || 'all');
  const [pendingReceiptsCount, setPendingReceiptsCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [paymentNote, setPaymentNote] = useState('');
  const [verifying, setVerifying] = useState(false);

  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'تأكيد',
    type: 'warning',
    action: null
  });

  useEffect(() => {
    const paramStatus = searchParams.get('paymentStatus');
    if (paramStatus && paramStatus !== paymentFilter) {
      setPaymentFilter(paramStatus);
      setCurrentPage(1);
    }
  }, [searchParams, paymentFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const fetchOrders = useCallback(async (page = currentPage) => {
    try {
      setLoading(true);
      const response = await api.get('/admin/orders', {
        params: {
          page,
          limit: 10,
          paymentStatus: paymentFilter,
          ...(debouncedSearch ? { search: debouncedSearch } : {})
        }
      });
      const data = response.data.data;

      if (data && typeof data === 'object' && !Array.isArray(data)) {
        setOrders(data.items || data.rows || []);
        setTotalPages(data.totalPages || 1);
        setTotalItems(data.totalItems || 0);
        setCurrentPage(data.currentPage || page);
        if (typeof data.pendingReceiptsCount === 'number') {
          setPendingReceiptsCount(data.pendingReceiptsCount);
        }
      } else {
        setOrders(Array.isArray(data) ? data : []);
        setTotalPages(1);
        setTotalItems(Array.isArray(data) ? data.length : 0);
      }
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, paymentFilter, debouncedSearch]);

  const handlePaymentTabChange = (nextStatus) => {
    setPaymentFilter(nextStatus);
    setCurrentPage(1);
    if (nextStatus === 'all') {
      searchParams.delete('paymentStatus');
    } else {
      searchParams.set('paymentStatus', nextStatus);
    }
    setSearchParams(searchParams, { replace: true });
  };

  useEffect(() => {
    fetchOrders(currentPage);
  }, [currentPage, fetchOrders]);

  useEffect(() => {
    const socket = getAdminSocket();
    if (!socket) return undefined;

    const onRealtimeOrder = () => fetchOrders(currentPage);
    socket.on('order:created', onRealtimeOrder);
    socket.on('order:status_updated', onRealtimeOrder);
    socket.on('order:payment_updated', onRealtimeOrder);

    return () => {
      socket.off('order:created', onRealtimeOrder);
      socket.off('order:status_updated', onRealtimeOrder);
      socket.off('order:payment_updated', onRealtimeOrder);
    };
  }, [currentPage, fetchOrders]);

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  const handleStatusChangeRequest = (order, newStatus) => {
    if (newStatus === order.status) return;

    const isCancel = newStatus === 'cancelled';
    const isComplete = newStatus === 'completed' || newStatus === 'delivered';

    const statusNames = {
      pending: 'قيد المراجعة',
      preparing: 'جاري التجهيز',
      on_the_way: 'في الطريق',
      delivered: 'تم التوصيل',
      new: 'طلب جديد',
      contacted: 'تم التواصل',
      in_progress: 'قيد التنفيذ',
      completed: 'تم الاتفاق',
      cancelled: 'ملغي'
    };

    setConfirmModal({
      isOpen: true,
      title: 'تغيير حالة الطلب',
      message: `هل أنت متأكد من تغيير حالة الطلب رقم #${order.orderNumber} إلى "${statusNames[newStatus] || newStatus}"؟`,
      confirmText: 'تأكيد التغيير',
      type: isCancel ? 'danger' : isComplete ? 'success' : 'primary',
      action: async () => {
        try {
          await api.put(`/admin/orders/${order.id}/status`, { status: newStatus });
          fetchOrders(currentPage);
        } catch (error) {
          console.error('Error updating order status:', error);
        }
      }
    });
  };

  const openOrderModal = (order) => {
    setSelectedOrder(order);
    setPaymentNote(order.paymentNote || '');
  };

  const handleVerifyPayment = async (paymentStatus) => {
    if (!selectedOrder) return;
    try {
      setVerifying(true);
      await api.put(`/admin/orders/${selectedOrder.id}/verify-payment`, {
        paymentStatus,
        paymentNote: paymentNote.trim() || null
      });
      setSelectedOrder(null);
      await fetchOrders(currentPage);
    } catch (error) {
      console.error('Error verifying payment:', error);
      alert(error.response?.data?.message || 'تعذر تحديث حالة الدفع');
    } finally {
      setVerifying(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'pending': return <span className="badge badge-warning">قيد المراجعة</span>;
      case 'preparing': return <span className="badge badge-primary">جاري التجهيز</span>;
      case 'on_the_way': return <span className="badge badge-primary">في الطريق</span>;
      case 'delivered': return <span className="badge badge-success">تم التوصيل</span>;
      case 'new': return <span className="badge badge-primary">طلب جديد</span>;
      case 'contacted': return <span className="badge badge-warning">تم التواصل</span>;
      case 'in_progress': return <span className="badge badge-warning">قيد التنفيذ</span>;
      case 'completed': return <span className="badge badge-success">تم الاتفاق</span>;
      case 'cancelled': return <span className="badge badge-danger">ملغي</span>;
      default: return <span className="badge">{status}</span>;
    }
  };

  const getPaymentBadge = (order) => {
    const meta = PAYMENT_STATUS_META[order.paymentStatus] || PAYMENT_STATUS_META.unpaid;
    return <span className={meta.className}>{meta.label}</span>;
  };

  const filteredOrders = orders;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
        <h1 style={{ margin: 0 }}>إدارة الطلبات ومراجعة الإيصالات</h1>
      </div>

      {/* Central Receipts Queue Tabs */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '18px', flexWrap: 'wrap' }}>
        {[
          { key: 'all', label: 'جميع الطلبات' },
          { key: 'pending_verification', label: 'طابور الحوالات المعلقة', badge: pendingReceiptsCount },
          { key: 'verified', label: 'حوالات مؤكدة' },
          { key: 'rejected', label: 'حوالات مرفوضة' },
          { key: 'unpaid', label: 'استلام / بدون إيصال' }
        ].map((tab) => {
          const active = paymentFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handlePaymentTabChange(tab.key)}
              className={`btn ${active ? 'btn-primary' : 'btn-secondary'}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '8px 14px', fontSize: '13px' }}
            >
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span style={{
                  background: active ? '#fff' : '#d97706',
                  color: active ? 'var(--primary-color)' : '#fff',
                  borderRadius: '999px',
                  padding: '1px 7px',
                  fontSize: '11px',
                  fontWeight: 800
                }}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="glass-card">
        <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
          <div className="input-group" style={{ flex: 1, minWidth: '240px', margin: 0 }}>
            <div style={{ position: 'relative' }}>
              <Search size={20} style={{ position: 'absolute', right: '12px', top: '12px', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="input-field"
                placeholder="ابحث برقم الطلب، العميل، المتجر أو رقم الحوالة..."
                style={{ paddingRight: '40px' }}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
          <select
            className="input-field"
            style={{ width: 'auto', minWidth: '210px', margin: 0 }}
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
          >
            <option value="all">كل حالات الدفع</option>
            <option value="pending_verification">حوالات بانتظار التأكيد</option>
            <option value="verified">حوالات مؤكدة</option>
            <option value="rejected">حوالات مرفوضة</option>
            <option value="unpaid">استلام / بدون إيصال</option>
          </select>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>رقم الطلب</th>
                <th>العميل</th>
                <th>المتجر</th>
                <th>المبلغ</th>
                <th>الدفع والإيصال</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    جاري تحميل الطلبات...
                  </td>
                </tr>
              ) : filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td style={{ fontWeight: 'bold' }}>{order.orderNumber}</td>
                  <td>
                    <div>{order.user?.fullName}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{order.user?.phone}</div>
                  </td>
                  <td>{order.store?.nameAr}</td>
                  <td style={{ fontWeight: 'bold', color: 'var(--primary-color)' }}>{order.totalAmount} ريال</td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                      <span style={{ fontSize: '12px', fontWeight: 600 }}>
                        {order.paymentMethodName || (order.paymentMethod === 'whatsapp_transfer' ? 'تحويل إلكتروني' : 'الدفع عند الاستلام')}
                      </span>
                      {getPaymentBadge(order)}
                      {order.paymentReference && (
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          مرجع: {order.paymentReference}
                        </span>
                      )}
                    </div>
                  </td>
                  <td>{getStatusBadge(order.status)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <select
                        className="input-field"
                        style={{ padding: '4px 8px', margin: 0, minWidth: '120px', fontSize: '12px' }}
                        value={order.status}
                        onChange={(e) => handleStatusChangeRequest(order, e.target.value)}
                      >
                        <option value="pending">قيد المراجعة</option>
                        <option value="preparing">جاري التجهيز</option>
                        <option value="on_the_way">في الطريق</option>
                        <option value="delivered">تم التوصيل</option>
                        <option value="new">طلب جديد</option>
                        <option value="completed">تم الاتفاق</option>
                        <option value="cancelled">ملغي</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => openOrderModal(order)}
                        className="btn"
                        style={{
                          padding: '6px 10px',
                          minWidth: 'auto',
                          background: order.paymentReceiptUrl || order.paymentStatus === 'pending_verification'
                            ? 'rgba(16, 185, 129, 0.14)'
                            : 'var(--bg-color)',
                          color: order.paymentReceiptUrl || order.paymentStatus === 'pending_verification'
                            ? '#059669'
                            : 'inherit'
                        }}
                        title="عرض التفاصيل ومراجعة الإيصال"
                      >
                        {order.paymentReceiptUrl ? <Receipt size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && filteredOrders.length === 0 && (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    لا توجد طلبات مطابقة للبحث
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          onPageChange={handlePageChange}
        />
      </div>

      {selectedOrder && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px'
          }}
        >
          <div className="glass-card" style={{ width: '100%', maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ margin: 0 }}>مراجعة الدفع والطلب #{selectedOrder.orderNumber}</h2>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}
              >
                <X size={22} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px', fontSize: '14px' }}>
              <div><strong>العميل:</strong> {selectedOrder.user?.fullName || '-'}</div>
              <div><strong>المتجر:</strong> {selectedOrder.store?.nameAr || '-'}</div>
              <div><strong>الإجمالي:</strong> {selectedOrder.totalAmount} ريال</div>
              <div><strong>حالة الدفع:</strong> {getPaymentBadge(selectedOrder)}</div>
              <div>
                <strong>وسيلة الدفع:</strong>{' '}
                {selectedOrder.paymentMethodName || (selectedOrder.paymentMethod === 'whatsapp_transfer' ? 'تحويل إلكتروني' : 'عند الاستلام')}
              </div>
              <div><strong>رقم المرجع:</strong> {selectedOrder.paymentReference || 'غير مرفق'}</div>
            </div>

            {selectedOrder.paymentReceiptUrl ? (
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>صورة إيصال التحويل:</div>
                <a
                  href={resolveMediaUrl(selectedOrder.paymentReceiptUrl)}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'block', textAlign: 'center' }}
                >
                  <img
                    src={resolveMediaUrl(selectedOrder.paymentReceiptUrl)}
                    alt="إيصال الدفع"
                    style={{ maxWidth: '100%', maxHeight: '320px', borderRadius: '10px', objectFit: 'contain', border: '1px solid rgba(148,163,184,0.3)' }}
                  />
                </a>
              </div>
            ) : (
              <div style={{ padding: '16px', borderRadius: '10px', background: 'rgba(148,163,184,0.1)', marginBottom: '16px', textAlign: 'center', fontSize: '13px' }}>
                لم يرفق العميل صورة إيصال لهذا الطلب.
              </div>
            )}

            <div className="input-group" style={{ marginBottom: '16px' }}>
              <label className="input-label">ملاحظة المراجعة للعميل / التاجر (اختياري أو سبب الرفض)</label>
              <input
                type="text"
                className="input-field"
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="مثال: تم التحقق من رقم الحوالة بنجاح أو الإيصال غير واضح..."
              />
            </div>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                disabled={verifying}
                onClick={() => handleVerifyPayment('rejected')}
                className="btn btn-danger"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <XCircle size={16} />
                رفض الإيصال
              </button>
              <button
                type="button"
                disabled={verifying}
                onClick={() => handleVerifyPayment('verified')}
                className="btn btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <CheckCircle size={16} />
                {verifying ? 'جاري التحديث...' : 'تأكيد استلام الدفع'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        type={confirmModal.type}
        onConfirm={async () => {
          if (confirmModal.action) await confirmModal.action();
          setConfirmModal({ ...confirmModal, isOpen: false });
        }}
        onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
      />
    </div>
  );
};

export default Orders;
