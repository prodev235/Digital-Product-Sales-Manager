import { useEffect } from 'react'
import { useLanguage } from '../i18n/LanguageContext.jsx'

export default function Modal({ title, onClose, children, width = 640 }) {
  const { t } = useLanguage()

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal" role="dialog" aria-modal="true" style={{ maxWidth: width }}>
        <div className="modal-header">
          <h2 className="card-title">{title}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label={t('close')}>
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}

export function ConfirmDialog({ message, onConfirm, onCancel, busy, error }) {
  const { t } = useLanguage()
  return (
    <Modal title={t('confirmTitle')} onClose={onCancel} width={440}>
      <p className="confirm-message">{message}</p>
      {error && <div className="alert alert-error">{error}</div>}
      <div className="modal-actions">
        <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
          {t('cancel')}
        </button>
        <button type="button" className="btn btn-danger-solid" onClick={onConfirm} disabled={busy} autoFocus>
          {t('confirmYes')}
        </button>
      </div>
    </Modal>
  )
}
