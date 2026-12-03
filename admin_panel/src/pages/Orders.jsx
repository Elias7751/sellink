import React, { useState, useEffect, useCallback } from 'react';
import { Search, Filter, Eye } from 'lucide-react';
import api from '../api/axios';
import Pagination from '../components/Pagination';
import ConfirmModal from '../components/ConfirmModal';

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Confirm modal state
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'تأكيد',
    type: 'warning',
    action: null
  });

  const fetchOrders = useCallback(async (page = currentPage) => {
    try {
      setLoading(true);
      const response = await api.get('/admin/orders', {
        params: { page, limit: 10 }
      });
      const data = response.data.data;

      if (data && typeof data === 'object' && !Array.isArray(data)) {
        setOrders(data.items || data.rows || []);
        setTotalPages(data.totalPages || 1);
        setTotalItems(data.totalItems || 0);
        setCurrentPage(data.currentPage || page);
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
  }, [currentPage]);

  useEffect(() => {
    fetchOrders(currentPage);
  }, [currentPage, fetchOrders]);

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  const handleStatusChangeRequest = (order, newStatus) => {
    if (newStatus === order.status) return;

    const isCancel = newStatus === 'cancelled';
    const isComplete = newStatus === 'completed';

    const statusNames = {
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

  const getStatusBadge = (status) => {
    switch (status) {
      case 'new': return <span className="badge badge-primary">طلب جديد</span>;
      case 'contacted': return <span className="badge badge-warning">تم التواصل</span>;
      case 'in_progress': return <span className="badge badge-warning">قيد التنفيذ</span>;
      case 'completed': return <span className="badge badge-success">تم الاتفاق</span>;
      case 'cancelled': return <span className="badge badge-danger">ملغي</span>;
      default: return <span className="badge">{status}</span>;
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (!searchQuery) return true;
    const orderNum = o.orderNumber?.toLowerCase() || '';
    const user = o.user?.fullName?.toLowerCase() || '';
    const store = o.store?.nameAr?.toLowerCase() || '';
    const q = searchQuery.toLowerCase();
    return orderNum.includes(q) || user.includes(q) || store.includes(q);
  });

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
        <h1>إدارة الطلبات (Leads)</h1>
      </div>

      <div className="glass-card">
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px' }}>
          <div className="input-group" style={{ flex: 1, margin: 0 }}>
            <div style={{ position: 'relative' }}>
              <Search size={20} style={{ position: 'absolute', right: '12px', top: '12px', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="input-field"
                placeholder="ابحث برقم الطلب أو اسم العميل أو المتجر..."
                style={{ paddingRight: '40px' }}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
          <button className="btn" style={{ background: 'white', border: '1px solid rgba(0,0,0,0.1)' }}>
            <Filter size={18} />
            تصفية
          </button>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>رقم الطلب</th>
                <th>العميل</th>
                <th>المتجر</th>
                <th>المبلغ</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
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
                  <td>{getStatusBadge(order.status)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <select
                        className="input-field"
                        style={{ padding: '4px 8px', margin: 0, minWidth: '120px', fontSize: '12px' }}
                        value={order.status}
                        onChange={(e) => handleStatusChangeRequest(order, e.target.value)}
                      >
                        <option value="new">طلب جديد</option>
                        <option value="contacted">تم التواصل</option>
                        <option value="in_progress">قيد التنفيذ</option>
                        <option value="completed">تم الاتفاق</option>
                        <option value="cancelled">ملغي</option>
                      </select>
                      <button className="btn" style={{ padding: '6px', minWidth: 'auto', background: 'var(--bg-color)' }} title="عرض التفاصيل">
                        <Eye size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && filteredOrders.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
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
