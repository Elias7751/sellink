import React, { useState, useEffect, useCallback } from 'react';
import { Search, Filter, Eye, EyeOff, Edit, Trash2, Package, Star } from 'lucide-react';
import api from '../api/axios';
import Pagination from '../components/Pagination';
import ConfirmModal from '../components/ConfirmModal';

const Products = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Modal confirmation states
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'تأكيد',
    type: 'danger',
    action: null
  });

  const fetchProducts = useCallback(async (page = currentPage) => {
    try {
      setLoading(true);
      const response = await api.get('/admin/products', {
        params: { page, limit: 10 }
      });
      const data = response.data.data;

      if (data && typeof data === 'object' && !Array.isArray(data)) {
        setProducts(data.items || data.rows || []);
        setTotalPages(data.totalPages || 1);
        setTotalItems(data.totalItems || 0);
        setCurrentPage(data.currentPage || page);
      } else {
        setProducts(Array.isArray(data) ? data : []);
        setTotalPages(1);
        setTotalItems(Array.isArray(data) ? data.length : 0);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  }, [currentPage]);

  useEffect(() => {
    fetchProducts(currentPage);
  }, [currentPage, fetchProducts]);

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  const promptToggleStatus = (product) => {
    const isHiding = product.status === 'active';
    setConfirmModal({
      isOpen: true,
      title: isHiding ? 'إخفاء المنتج' : 'إظهار المنتج',
      message: isHiding
        ? `هل أنت متأكد من إخفاء المنتج "${product.name}"؟ لن يظهر للعملاء في المتجر.`
        : `هل أنت متأكد من إعادة إظهار المنتج "${product.name}"؟`,
      confirmText: isHiding ? 'إخفاء' : 'إظهار',
      type: isHiding ? 'warning' : 'primary',
      action: async () => {
        try {
          await api.put(`/admin/products/${product.id}/status`);
          fetchProducts(currentPage);
        } catch (error) {
          console.error('Error toggling product status:', error);
        }
      }
    });
  };

  const promptDeleteProduct = (product) => {
    setConfirmModal({
      isOpen: true,
      title: 'حذف المنتج',
      message: `هل أنت متأكد من حذف المنتج "${product.name}" نهائياً؟ هذا الإجراء لا يمكن التراجع عنه.`,
      confirmText: 'حذف نهائي',
      type: 'danger',
      action: async () => {
        try {
          await api.delete(`/products/${product.id}`);
          fetchProducts(currentPage);
        } catch (error) {
          console.error('Error deleting product:', error);
        }
      }
    });
  };

  const handleToggleFeatured = async (id) => {
    try {
      await api.put(`/admin/products/${id}/featured`);
      fetchProducts(currentPage);
    } catch (error) {
      console.error('Error toggling product featured status:', error);
    }
  };

  const filteredProducts = products.filter((p) => {
    if (!searchQuery) return true;
    const name = p.name?.toLowerCase() || '';
    const store = p.store?.nameAr?.toLowerCase() || '';
    const q = searchQuery.toLowerCase();
    return name.includes(q) || store.includes(q);
  });

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
        <h1>إدارة المنتجات</h1>
      </div>

      <div className="glass-card">
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px' }}>
          <div className="input-group" style={{ flex: 1, margin: 0 }}>
            <div style={{ position: 'relative' }}>
              <Search size={20} style={{ position: 'absolute', right: '12px', top: '12px', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="input-field"
                placeholder="ابحث باسم المنتج أو المتجر..."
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
                <th>المنتج</th>
                <th>المتجر</th>
                <th>السعر</th>
                <th>المخزون</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    جاري تحميل المنتجات...
                  </td>
                </tr>
              ) : filteredProducts.map((product) => (
                <tr key={product.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'var(--bg-color)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {product.images && product.images.length > 0 ? (
                          <img src={product.images[0]} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }} />
                        ) : (
                          <Package size={20} color="var(--text-muted)" />
                        )}
                      </div>
                      <div>
                        <div style={{ fontWeight: '600' }}>{product.name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{product.category?.nameAr}</div>
                      </div>
                    </div>
                  </td>
                  <td>{product.store?.nameAr}</td>
                  <td>
                    <div style={{ fontWeight: 'bold', color: 'var(--primary-color)' }}>{product.price} ريال</div>
                    {product.discountPrice && <div style={{ fontSize: '12px', textDecoration: 'line-through', color: 'var(--text-muted)' }}>{product.discountPrice} ريال</div>}
                  </td>
                  <td>{product.stock} {product.unit}</td>
                  <td>
                    <span className={`badge ${product.status === 'active' ? 'badge-success' : 'badge-warning'}`}>
                      {product.status === 'active' ? 'ظاهر' : 'مخفي'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        onClick={() => promptToggleStatus(product)}
                        className={`btn ${product.status === 'active' ? 'btn-warning' : 'btn-success'}`}
                        style={{ padding: '6px', minWidth: 'auto' }}
                        title={product.status === 'active' ? 'إخفاء' : 'إظهار'}
                      >
                        {product.status === 'active' ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                      <button
                        onClick={() => handleToggleFeatured(product.id)}
                        className="btn"
                        style={{ padding: '6px', minWidth: 'auto', background: product.isFeatured ? '#FFF9C4' : 'var(--bg-color)', color: product.isFeatured ? '#FBC02D' : '#aaa' }}
                        title={product.isFeatured ? 'إلغاء التمييز' : 'تمييز المنتج'}
                      >
                        <Star size={16} fill={product.isFeatured ? 'currentColor' : 'none'} />
                      </button>
                      <button className="btn" style={{ padding: '6px', minWidth: 'auto', background: 'var(--bg-color)' }} title="تعديل">
                        <Edit size={16} />
                      </button>
                      <button
                        onClick={() => promptDeleteProduct(product)}
                        className="btn btn-danger"
                        style={{ padding: '6px', minWidth: 'auto' }}
                        title="حذف"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && filteredProducts.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    لا توجد منتجات مطابقة للبحث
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

export default Products;
