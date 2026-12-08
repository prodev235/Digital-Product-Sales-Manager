import { useMemo, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext.jsx'
import { CAMPAIGN_STATUSES } from '../i18n/translations.js'
import Modal, { ConfirmDialog } from './Modal.jsx'
import MarketingForm from './MarketingForm.jsx'

const EMPTY_FILTERS = { product: '', status: '', from: '', to: '' }

export default function MarketingManagement({ campaigns, products, onChanged }) {
  const { t, tError } = useLanguage()
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState(null)
  const [notice, setNotice] = useState(null)

  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }))
  const hasFilters = Object.values(filters).some(Boolean)

  const filtered = useMemo(
    () =>
      campaigns.filter((c) => {
        if (filters.product === 'none' && c.product_id) return false
        if (filters.product && filters.product !== 'none' && String(c.product_id) !== filters.product)
          return false
        if (filters.status && c.status !== filters.status) return false
        // Date filter: keep campaigns whose period overlaps the selected range
        const start = c.start_date || c.end_date
        const end = c.end_date || c.start_date
        if ((filters.from || filters.to) && !start) return false
        if (filters.from && end < filters.from) return false
        if (filters.to && start > filters.to) return false
        return true
      }),
    [campaigns, filters]
  )

  function flash(text) {
    setNotice(text)
    setTimeout(() => setNotice(null), 3000)
  }

  async function confirmDelete() {
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await window.api.deleteCampaign(deleting.id)
      setDeleting(null)
      flash(t('campaignDeleted'))
      onChanged?.()
    } catch (err) {
      setDeleteError(tError(err))
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <main className="layout">
      <div className="col-side">
        <section className="card">
          <h2 className="card-title">{t('addCampaign')}</h2>
          <MarketingForm
            products={products}
            onSaved={() => {
              flash(t('campaignSaved'))
              onChanged?.()
            }}
          />
        </section>
      </div>

      <div className="col-main">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">{t('marketing')}</h2>
            <span className="badge">{hasFilters ? `${filtered.length} / ${campaigns.length}` : campaigns.length}</span>
          </div>

          <div className="filters">
            <select value={filters.product} onChange={setFilter('product')} aria-label={t('linkedProduct')}>
              <option value="">
                {t('linkedProduct')}: {t('all')}
              </option>
              <option value="none">{t('noLinkedProduct')}</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select value={filters.status} onChange={setFilter('status')} aria-label={t('status')}>
              <option value="">
                {t('status')}: {t('all')}
              </option>
              {CAMPAIGN_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t('campaignStatuses')[s]}
                </option>
              ))}
            </select>
            <label className="filter-date">
              <span>{t('from')}</span>
              <input type="date" dir="ltr" lang="en" value={filters.from} onChange={setFilter('from')} />
            </label>
            <label className="filter-date">
              <span>{t('to')}</span>
              <input type="date" dir="ltr" lang="en" value={filters.to} onChange={setFilter('to')} />
            </label>
            {hasFilters && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilters(EMPTY_FILTERS)}>
                {t('clearFilters')}
              </button>
            )}
          </div>

          {notice && <div className="alert alert-success">{notice}</div>}

          {campaigns.length === 0 ? (
            <p className="empty">{t('noCampaigns')}</p>
          ) : filtered.length === 0 ? (
            <p className="empty">{t('noMatchingCampaigns')}</p>
          ) : (
            <div className="campaign-list">
              {filtered.map((c) => (
                <article key={c.id} className="campaign">
                  <div className="campaign-head">
                    <h3>{c.title}</h3>
                    <span className={`pill camp-${c.status}`}>{t('campaignStatuses')[c.status]}</span>
                  </div>
                  <dl className="campaign-meta">
                    <div>
                      <dt>{t('campaignType')}</dt>
                      <dd>{t('campaignTypes')[c.campaign_type]}</dd>
                    </div>
                    <div>
                      <dt>{t('linkedProduct')}</dt>
                      <dd dir="ltr" lang="en">{c.product_name || t('none')}</dd>
                    </div>
                    <div>
                      <dt>{t('startDate')}</dt>
                      <dd dir="ltr" lang="en">{c.start_date || t('none')}</dd>
                    </div>
                    <div>
                      <dt>{t('endDate')}</dt>
                      <dd dir="ltr" lang="en">{c.end_date || t('none')}</dd>
                    </div>
                    <div title={t('linkedSalesHint')}>
                      <dt>{t('linkedSalesCount')}</dt>
                      <dd dir="ltr" lang="en" className="strong">
                        {c.linked_sales_count ?? t('none')}
                      </dd>
                    </div>
                  </dl>
                  {c.notes && <p className="campaign-notes">{c.notes}</p>}
                  <div className="row-actions">
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(c)}>
                      {t('edit')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => {
                        setDeleteError(null)
                        setDeleting(c)
                      }}
                    >
                      {t('delete')}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
          <p className="hint">{t('linkedSalesHint')}</p>
        </section>
      </div>

      {editing && (
        <Modal title={t('editCampaign')} onClose={() => setEditing(null)} width={560}>
          <MarketingForm
            key={editing.id}
            campaign={editing}
            products={products}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null)
              flash(t('campaignSaved'))
              onChanged?.()
            }}
          />
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          message={
            <>
              {t('confirmDeleteCampaign')}
              <br />
              <strong>{deleting.title}</strong>
            </>
          }
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}
    </main>
  )
}
