import { useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext.jsx'
import { CAMPAIGN_TYPES, CAMPAIGN_STATUSES } from '../i18n/translations.js'

function initialState(c) {
  return {
    title: c?.title ?? '',
    product_id: c?.product_id ? String(c.product_id) : '',
    campaign_type: c?.campaign_type ?? 'haraj_ad',
    start_date: c?.start_date ?? '',
    end_date: c?.end_date ?? '',
    status: c?.status ?? 'idea',
    notes: c?.notes ?? '',
  }
}

export default function MarketingForm({ campaign, products, onSaved, onCancel }) {
  const { t, tError } = useLanguage()
  const isEdit = Boolean(campaign)
  const [form, setForm] = useState(() => initialState(campaign))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.title.trim()) return setError(t('errors').TITLE_REQUIRED)
    if (form.start_date && form.end_date && form.end_date < form.start_date)
      return setError(t('errors').INVALID_DATE_RANGE)
    setSaving(true)
    setError(null)
    try {
      const payload = { ...form, product_id: form.product_id ? Number(form.product_id) : null }
      const saved = isEdit
        ? await window.api.updateCampaign(campaign.id, payload)
        : await window.api.addCampaign(payload)
      if (!isEdit) setForm(initialState(null))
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
        <span>{t('campaignTitle')} *</span>
        <input type="text" value={form.title} onChange={set('title')} />
      </label>
      <label className="field">
        <span>{t('linkedProduct')}</span>
        <select value={form.product_id} onChange={set('product_id')}>
          <option value="">{t('noLinkedProduct')}</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <div className="form-row">
        <label className="field">
          <span>{t('campaignType')}</span>
          <select value={form.campaign_type} onChange={set('campaign_type')}>
            {CAMPAIGN_TYPES.map((c) => (
              <option key={c} value={c}>
                {t('campaignTypes')[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('status')}</span>
          <select value={form.status} onChange={set('status')}>
            {CAMPAIGN_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t('campaignStatuses')[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="form-row">
        <label className="field">
          <span>{t('startDate')}</span>
          <input type="date" dir="ltr" lang="en" value={form.start_date} onChange={set('start_date')} />
        </label>
        <label className="field">
          <span>{t('endDate')}</span>
          <input type="date" dir="ltr" lang="en" value={form.end_date} onChange={set('end_date')} />
        </label>
      </div>
      <label className="field">
        <span>{t('notes')}</span>
        <textarea rows={3} value={form.notes} onChange={set('notes')} placeholder={t('notePlaceholder')} />
      </label>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="modal-actions">
        {onCancel && (
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={saving}>
            {t('cancel')}
          </button>
        )}
        <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
          {saving ? t('saving') : isEdit ? t('saveChanges') : t('addCampaign')}
        </button>
      </div>
    </form>
  )
}
