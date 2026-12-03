import React from 'react';
import { AlertTriangle, Info, CheckCircle2, X } from 'lucide-react';

const ConfirmModal = ({
  isOpen = false,
  title = 'تأكيد الإجراء',
  message = 'هل أنت متأكد من تنفيذ هذا الإجراء؟',
  confirmText = 'تأكيد',
  cancelText = 'إلغاء',
  type = 'danger', // 'danger' | 'warning' | 'primary'
  loading = false,
  onConfirm,
  onClose
}) => {
  if (!isOpen) return null;

  const getTypeConfig = () => {
    switch (type) {
      case 'warning':
        return {
          icon: AlertTriangle,
          iconColor: '#f59e0b',
          iconBg: 'rgba(245, 158, 11, 0.1)',
          btnBg: '#f59e0b',
          btnColor: '#fff'
        };
      case 'primary':
        return {
          icon: Info,
          iconColor: 'var(--primary-color)',
          iconBg: 'rgba(0, 191, 165, 0.1)',
          btnBg: 'var(--primary-color)',
          btnColor: '#fff'
        };
      case 'success':
        return {
          icon: CheckCircle2,
          iconColor: 'var(--success)',
          iconBg: 'rgba(46, 204, 113, 0.1)',
          btnBg: 'var(--success)',
          btnColor: '#fff'
        };
      case 'danger':
      default:
        return {
          icon: AlertTriangle,
          iconColor: 'var(--danger)',
          iconBg: 'rgba(231, 76, 60, 0.1)',
          btnBg: 'var(--danger)',
          btnColor: '#fff'
        };
    }
  };

  const config = getTypeConfig();
  const IconComponent = config.icon;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '16px'
      }}
      onClick={onClose}
    >
      <div
        className="glass-card"
        style={{
          width: '100%',
          maxWidth: '440px',
          background: '#ffffff',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 20px 45px rgba(0, 0, 0, 0.2)',
          position: 'relative'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '16px',
            left: '16px',
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            padding: '4px',
            borderRadius: '6px'
          }}
        >
          <X size={18} />
        </button>

        <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start', marginBottom: '20px' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              backgroundColor: config.iconBg,
              color: config.iconColor,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <IconComponent size={26} />
          </div>
          <div>
            <h3 style={{ margin: '0 0 6px 0', fontSize: '18px', color: 'var(--text-main)' }}>{title}</h3>
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted)', lineHeight: '1.5' }}>
              {message}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '24px' }}>
          <button
            type="button"
            className="btn"
            onClick={onClose}
            disabled={loading}
            style={{
              background: '#f1f5f9',
              color: 'var(--text-main)',
              border: '1px solid rgba(0,0,0,0.06)',
              padding: '8px 18px',
              fontSize: '14px'
            }}
          >
            {cancelText}
          </button>
          <button
            type="button"
            className="btn"
            onClick={onConfirm}
            disabled={loading}
            style={{
              backgroundColor: config.btnBg,
              color: config.btnColor,
              padding: '8px 20px',
              fontSize: '14px',
              opacity: loading ? 0.7 : 1
            }}
          >
            {loading ? 'جاري التنفيذ...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
