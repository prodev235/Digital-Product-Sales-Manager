import { useMemo, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext.jsx'
import { SALE_TYPES, ORDER_STATUSES, PAYMENT_STATUSES } from '../i18n/translations.js'
import Modal, { ConfirmDialog } from './Modal.jsx'
import AddSaleForm from './AddSaleForm.jsx'

const EMPTY_FILTERS = {
  product: '',
  saleType: '',
  orderStatus: '',
  paymentStatus: '',
  from: '',
  to: '',
  q: '',
}

function SaleDetails({ sale }) {
  const { t, formatMoney } = useLanguage()
  const none = t('none')
  const rows = [
    [t('product'), <span dir="ltr" lang="en">{sale.product_name}</span>],
    [t('saleType'), t('saleTypes')[sale.sale_type]],
    [t('quantity'), sale.quantity],
    [t('unitPrice'), formatMoney(sale.unit_price)],
    [t('totalPrice'), formatMoney(sale.sale_price)],
    [t('commission'), formatMoney(sale.commission)],
    [t('net'), <strong className="strong">{formatMoney(sale.net_amount)}</strong>],
    [t('saleDate'), sale.sale_date],
    [t('deliveryDate'), sale.delivery_date || none],
    [t('orderStatus'), t('orderStatuses')[sale.order_status]],
    [t('paymentStatus'), t('paymentStatuses')[sale.payment_status]],
    [t('customerName'), sale.customer_name || none],
    [t('customerPhone'), sale.customer_phone || none],
    [t('harajUsername'), sale.haraj_username || none],
    [t('harajOrderNumber'), sale.haraj_order_number || none],
    [t('note'), sale.note || none],
    [t('createdAt'), new Date(sale.created_at).toLocaleString()],
  ]
  return (
    <dl className="details-grid">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export default function SalesList({ sales, products, onChanged }) {
  const { t, tError, formatMoney } = useLanguage()
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [viewing, setViewing] = useState(null)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState(null)
  const [notice, setNotice] = useState(null)

  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }))
  const hasFilters = Object.values(filters).some(Boolean)

  const filtered = useMemo(() => {
    const q = filters.q.trim().toLowerCase()
    return sales.filter((s) => {
      if (filters.product && String(s.product_id) !== filters.product) return false
      if (filters.saleType && s.sale_type !== filters.saleType) return false
      if (filters.orderStatus && s.order_status !== filters.orderStatus) return false
      if (filters.paymentStatus && s.payment_status !== filters.paymentStatus) return false
      if (filters.from && s.sale_date < filters.from) return false
      if (filters.to && s.sale_date > filters.to) return false
      if (q) {
        const haystack = [s.customer_name, s.customer_phone, s.haraj_order_number, s.haraj_username]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [sales, filters])

  function flash(text) {
    setNotice(text)
    setTimeout(() => setNotice(null), 3000)
  }

  async function confirmDelete() {
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await window.api.deleteSale(deleting.id)
      setDeleting(null)
      flash(t('saleDeleted'))
      onChanged?.()
    } catch (err) {
      setDeleteError(tError(err))
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">{t('salesHistory')}</h2>
        <span className="badge">
          {t('salesCount')}: {hasFilters ? `${filtered.length} / ${sales.length}` : sales.length}
        </span>
      </div>

      <div className="filters">
        <input
          type="search"
          className="filter-search"
          placeholder={`${t('search')}: ${t('searchSalesPlaceholder')}`}
          value={filters.q}
          onChange={setFilter('q')}
        />
        <select value={filters.product} onChange={setFilter('product')} aria-label={t('product')}>
          <option value="">
            {t('product')}: {t('all')}
          </option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select value={filters.saleType} onChange={setFilter('saleType')} aria-label={t('saleType')}>
          <option value="">
            {t('saleType')}: {t('all')}
          </option>
          {SALE_TYPES.map((s) => (
            <option key={s} value={s}>
              {t('saleTypes')[s]}
            </option>
          ))}
        </select>
        <select value={filters.orderStatus} onChange={setFilter('orderStatus')} aria-label={t('orderStatus')}>
          <option value="">
            {t('orderStatus')}: {t('all')}
          </option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t('orderStatuses')[s]}
            </option>
          ))}
        </select>
        <select
          value={filters.paymentStatus}
          onChange={setFilter('paymentStatus')}
          aria-label={t('paymentStatus')}
        >
          <option value="">
            {t('paymentStatus')}: {t('all')}
          </option>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t('paymentStatuses')[s]}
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

      {sales.length === 0 ? (
        <p className="empty">{t('noSales')}</p>
      ) : filtered.length === 0 ? (
        <p className="empty">{t('noMatchingSales')}</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{t('product')}</th>
                <th>{t('saleType')}</th>
                <th>{t('quantity')}</th>
                <th>{t('price')}</th>
                <th>{t('commission')}</th>
                <th>{t('net')}</th>
                <th>{t('date')}</th>
                <th>{t('customer')}</th>
                <th>{t('orderStatus')}</th>
                <th>{t('paymentStatus')}</th>
                <th>{t('actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id}>
                  <td dir="ltr" lang="en" className="cell-product">{s.product_name}</td>
                  <td>
                    <span className={`pill pill-${s.sale_type}`}>{t('saleTypes')[s.sale_type]}</span>
                  </td>
                  <td dir="ltr" lang="en" className="num">{s.quantity}</td>
                  <td dir="ltr" lang="en" className="num">{formatMoney(s.sale_price)}</td>
                  <td dir="ltr" lang="en" className="num">{formatMoney(s.commission)}</td>
                  <td dir="ltr" lang="en" className="num strong">{formatMoney(s.net_amount)}</td>
                  <td dir="ltr" lang="en" className="num">{s.sale_date}</td>
                  <td className="cell-note">{s.customer_name || s.customer_phone || t('none')}</td>
                  <td>
                    <span className={`pill status-${s.order_status}`}>{t('orderStatuses')[s.order_status]}</span>
                  </td>
                  <td>
                    <span className={`pill pay-${s.payment_status}`}>
                      {t('paymentStatuses')[s.payment_status]}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setViewing(s)}>
                        {t('details')}
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(s)}>
                        {t('edit')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          setDeleteError(null)
                          setDeleting(s)
                        }}
                      >
                        {t('delete')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {viewing && (
        <Modal title={t('saleDetails')} onClose={() => setViewing(null)}>
          <SaleDetails sale={viewing} />
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setEditing(viewing)
                setViewing(null)
              }}
            >
              {t('edit')}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setViewing(null)}>
              {t('close')}
            </button>
          </div>
        </Modal>
      )}

      {editing && (
        <Modal title={t('editSale')} onClose={() => setEditing(null)} width={720}>
          <AddSaleForm
            key={editing.id}
            products={products}
            sale={editing}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null)
              flash(t('saleUpdated'))
              onChanged?.()
            }}
          />
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          message={
            <>
              {t('confirmDeleteSale')}
              <br />
              <strong dir="ltr" lang="en">
                {deleting.product_name} — {formatMoney(deleting.sale_price)} — {deleting.sale_date}
              </strong>
            </>
          }
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}
    </section>
  )
}
