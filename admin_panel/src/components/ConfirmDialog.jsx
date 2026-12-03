import React, { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

/**
 * Accessible native <dialog> confirmation modal.
 * Follows modern web guidance: uses showModal(), autofocus on the safe Cancel action,
 * avoids redundant role/aria-modal, and resets returnValue on close.
 */
const ConfirmDialog = ({
    open,
    title,
    message,
    confirmLabel = 'تأكيد',
    cancelLabel = 'إلغاء',
    variant = 'danger',
    onConfirm,
    onCancel
}) => {
    const dialogRef = useRef(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (open && !dialog.open) {
            dialog.showModal();
        } else if (!open && dialog.open) {
            dialog.close();
        }
    }, [open]);

    const handleClose = () => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const result = dialog.returnValue;
        dialog.returnValue = '';
        if (result === 'confirm') {
            onConfirm?.();
        } else {
            onCancel?.();
        }
    };

    return (
        <dialog
            ref={dialogRef}
            className="enterprise-dialog"
            aria-labelledby="confirm-dialog-title"
            onClose={handleClose}
        >
            <div className="enterprise-dialog-body">
                <div className={`dialog-icon-badge ${variant}`}>
                    <AlertTriangle size={22} />
                </div>
                <h2 id="confirm-dialog-title" className="dialog-title">
                    {title}
                </h2>
                {message && <p className="dialog-message">{message}</p>}

                <form method="dialog" className="dialog-actions">
                    <button
                        type="submit"
                        value="cancel"
                        autoFocus
                        className="btn btn-secondary"
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="submit"
                        value="confirm"
                        className={`btn ${variant === 'danger' ? 'btn-danger' : 'btn-primary'}`}
                    >
                        {confirmLabel}
                    </button>
                </form>
            </div>
        </dialog>
    );
};

export default ConfirmDialog;
