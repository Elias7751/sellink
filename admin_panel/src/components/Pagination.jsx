import React from 'react';
import { ChevronRight, ChevronLeft } from 'lucide-react';

const Pagination = ({ currentPage = 1, totalPages = 1, totalItems = 0, onPageChange }) => {
  if (totalPages <= 1) return null;

  // Generate page numbers to display
  const getPages = () => {
    const pages = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);

    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  };

  const pages = getPages();

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '16px 20px',
      marginTop: '16px',
      borderTop: '1px solid rgba(0, 0, 0, 0.05)',
      flexWrap: 'wrap',
      gap: '12px'
    }}>
      <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
        عرض الصفحة <strong style={{ color: 'var(--text-main)' }}>{currentPage}</strong> من{' '}
        <strong style={{ color: 'var(--text-main)' }}>{totalPages}</strong>
        {totalItems > 0 && <span> (إجمالي {totalItems} عنصر)</span>}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            padding: '6px 12px',
            borderRadius: '8px',
            border: '1px solid rgba(0, 0, 0, 0.1)',
            background: currentPage <= 1 ? 'rgba(0, 0, 0, 0.03)' : '#fff',
            color: currentPage <= 1 ? 'var(--text-muted)' : 'var(--text-main)',
            cursor: currentPage <= 1 ? 'not-allowed' : 'pointer',
            fontSize: '13px',
            fontWeight: 600,
            transition: 'all 0.2s'
          }}
        >
          <ChevronRight size={16} />
          السابق
        </button>

        {pages.map((pageNum) => (
          <button
            key={pageNum}
            onClick={() => onPageChange(pageNum)}
            style={{
              minWidth: '34px',
              height: '34px',
              padding: '0 8px',
              borderRadius: '8px',
              border: pageNum === currentPage ? 'none' : '1px solid rgba(0, 0, 0, 0.08)',
              background: pageNum === currentPage ? 'var(--primary-color)' : '#fff',
              color: pageNum === currentPage ? '#fff' : 'var(--text-main)',
              fontWeight: pageNum === currentPage ? 700 : 500,
              fontSize: '13px',
              cursor: 'pointer',
              boxShadow: pageNum === currentPage ? '0 2px 8px rgba(0, 191, 165, 0.3)' : 'none',
              transition: 'all 0.2s'
            }}
          >
            {pageNum}
          </button>
        ))}

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            padding: '6px 12px',
            borderRadius: '8px',
            border: '1px solid rgba(0, 0, 0, 0.1)',
            background: currentPage >= totalPages ? 'rgba(0, 0, 0, 0.03)' : '#fff',
            color: currentPage >= totalPages ? 'var(--text-muted)' : 'var(--text-main)',
            cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer',
            fontSize: '13px',
            fontWeight: 600,
            transition: 'all 0.2s'
          }}
        >
          التالي
          <ChevronLeft size={16} />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
