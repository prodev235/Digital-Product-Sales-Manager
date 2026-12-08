import { useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext.jsx'

export default function ProductForm({ product, onSaved, onCancel }) {
  const { t, tError } = useLanguage()
  const isEdit = Boolean(product)
  const [name, setName] = useState(product?.name ?? '')
  const [price, setPrice] = useState(product ? String(product.default_price ?? 0) : '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const priceValid = price === '' || (Number.isFinite(Number(price)) && Number(price) >= 0)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!name.trim()) return setError(t('errors').PRODUCT_NAME_REQUIRED)
    if (!priceValid) return setError(t('errors').INVALID_DEFAULT_PRICE)
    setSaving(true)
    setError(null)
    try {
      const payload = { name: name.trim(), default_price: price === '' ? 0 : Number(price) }
      const saved = isEdit
        ? await window.api.updateProduct(product.id, payload)
        : await window.api.addProduct(payload)
      if (!isEdit) {
        setName('')
        setPrice('')
      }
      onSaved?.(saved)
    } catch (err) {
      setError(tError(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <label className="field">
        <span>{t('productName')} *</span>
        <input type="text" dir="ltr" lang="en" value={name} onChange={(e) => setName(e.target.value)} autoFocus={isEdit} />
      </label>
      <label className="field">
        <span>{t('defaultPrice')}</span>
        <input
          type="number"
          min="0"
          step="0.01"
          dir="ltr" lang="en"
          placeholder="0.00"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className={!priceValid ? 'invalid' : ''}
        />
      </label>
      <div className="field">
        <span>{t('stockType')}</span>
        <div className="readonly-field">{t('stockUnlimited')}</div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="modal-actions">
        {onCancel && (
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={saving}>
            {t('cancel')}
          </button>
        )}
        <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
          {saving ? t('saving') : isEdit ? t('saveChanges') : t('addProduct')}
        </button>
      </div>
    </form>
  )
}
