import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowLeft } from 'lucide-react';

const QUICK_ROUTES = [
  { path: '/', label: 'لوحة القيادة والمؤشرات', group: 'النظرة العامة' },
  { path: '/reports', label: 'التقارير الحية وتصدير CSV', group: 'النظرة العامة' },
  { path: '/merchants', label: 'التجار والمتاجر (اعتماد، تمييز، باقات)', group: 'التجارة' },
  { path: '/featured-stores', label: 'المتاجر المميزة', group: 'التجارة' },
  { path: '/products', label: 'إدارة المنتجات', group: 'التجارة' },
  { path: '/orders', label: 'الطلبات (Leads)', group: 'التجارة' },
  { path: '/customers', label: 'إدارة العملاء', group: 'التجارة' },
  { path: '/categories', label: 'التصنيفات والأقسام', group: 'التصنيف والتسويق' },
  { path: '/cities', label: 'المحافظات والمناطق', group: 'التصنيف والتسويق' },
  { path: '/banners', label: 'إعلانات البنرات', group: 'التصنيف والتسويق' },
  { path: '/coupons', label: 'كوبونات الخصم', group: 'التصنيف والتسويق' },
  { path: '/subscriptions', label: 'خطط الاشتراكات', group: 'التصنيف والتسويق' },
  { path: '/reviews', label: 'مراجعة التقييمات', group: 'الدعم والرقابة' },
  { path: '/tickets', label: 'تذاكر الدعم الفني', group: 'الدعم والرقابة' },
  { path: '/notifications', label: 'إرسال إشعارات جماعية', group: 'الدعم والرقابة' },
  { path: '/logs', label: 'سجل النشاطات (Audit Logs)', group: 'الدعم والرقابة' },
  { path: '/admins', label: 'المشرفين والصلاحيات', group: 'الإعدادات' },
  { path: '/settings', label: 'إعدادات النظام، الصيانة، والكاش', group: 'الإعدادات' },
  { path: '/legal-settings', label: 'الصفحات القانونية', group: 'الإعدادات' }
];

const QuickSearch = ({ open, onClose }) => {
  const [query, setQuery] = useState('');
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setQuery('');
      dialog.showModal();
      setTimeout(() => inputRef.current?.focus(), 20);
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const filtered = QUICK_ROUTES.filter(
    (r) => r.label.toLowerCase().includes(query.toLowerCase()) || r.group.toLowerCase().includes(query.toLowerCase())
  );

  const handleSelect = (path) => {
    navigate(path);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="enterprise-dialog"
      style={{ maxWidth: '520px', marginTop: '10vh' }}
      aria-label="البحث السريع في لوحة التحكم"
      onClose={onClose}
    >
      <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Search size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="انتقل بسرعة إلى أي صفحة أو أداة (مثال: الصيانة، التجار، التقارير)..."
          style={{
            border: 'none',
            outline: 'none',
            background: 'transparent',
            color: 'var(--text-main)',
            width: '100%',
            fontSize: '14px'
          }}
        />
        <button type="button" onClick={onClose} className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '12px' }}>
          Esc
        </button>
      </div>

      <div style={{ maxHeight: '340px', overflowY: 'auto', padding: '8px' }}>
        {filtered.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13.5px' }}>
            لا توجد نتائج مطابقة
          </div>
        ) : (
          filtered.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => handleSelect(item.path)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 12px',
                borderRadius: '8px',
                border: 'none',
                background: 'transparent',
                color: 'var(--text-main)',
                cursor: 'pointer',
                textAlign: 'right',
                fontSize: '13.5px'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface-alt)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{item.label}</div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{item.group}</div>
              </div>
              <ArrowLeft size={15} style={{ color: 'var(--text-muted)' }} />
            </button>
          ))
        )}
      </div>
    </dialog>
  );
};

export default QuickSearch;
