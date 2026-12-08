import { useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext.jsx'
import Modal, { ConfirmDialog } from './Modal.jsx'
import ProductForm from './ProductForm.jsx'

export default function ProductsManagement({ products, onChanged }) {
  const { t, tError, formatMoney } = useLanguage()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState(null)
  const [notice, setNotice] = useState(null)

  const q = query.trim().toLowerCase()
  const filtered = q ? products.filter((p) => p.name.toLowerCase().includes(q)) : products

  function flash(text) {
    setNotice(text)
    setTimeout(() => setNotice(null), 3000)
  }

  async function confirmDelete() {
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await window.api.deleteProduct(deleting.id)
      setDeleting(null)
      flash(t('productDeleted'))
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
          <h2 className="card-title">{t('addProduct')}</h2>
          <ProductForm
            onSaved={() => {
              flash(t('productSaved'))
              onChanged?.()
            }}
          />
        </section>
      </div>

      <div className="col-main">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">{t('productsManagement')}</h2>
            <span className="badge">{q ? `${filtered.length} / ${products.length}` : products.length}</span>
          </div>

          <div className="filters">
            <input
              type="search"
              className="filter-search"
              placeholder={t('searchProductPlaceholder')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {notice && <div className="alert alert-success">{notice}</div>}

          {products.length === 0 ? (
            <p className="empty">{t('noProducts')}</p>
          ) : filtered.length === 0 ? (
            <p className="empty">{t('noMatchingProducts')}</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t('productName')}</th>
                    <th>{t('defaultPrice')}</th>
                    <th>{t('stockType')}</th>
                    <th>{t('linkedSales')}</th>
                    <th>{t('actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => (
                    <tr key={p.id}>
                      <td dir="ltr" className="cell-product">{p.name}</td>
                      <td dir="ltr" className="num">{formatMoney(p.default_price)}</td>
                      <td>
                        <span className="pill pill-unlimited">{t('stockUnlimited')}</span>
                      </td>
                      <td dir="ltr" className="num">{p.sales_count}</td>
                      <td>
                        <div className="row-actions">
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(p)}>
                            {t('edit')}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            title={p.sales_count > 0 ? t('errors').PRODUCT_HAS_SALES : undefined}
                            onClick={() => {
                              setDeleteError(p.sales_count > 0 ? t('errors').PRODUCT_HAS_SALES : null)
                              setDeleting(p)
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
        </section>
      </div>

      {editing && (
        <Modal title={t('editProduct')} onClose={() => setEditing(null)} width={460}>
          <ProductForm
            key={editing.id}
            product={editing}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null)
              flash(t('productSaved'))
              onChanged?.()
            }}
          />
        </Modal>
      )}

      {deleting &&
        (deleting.sales_count > 0 ? (
          <Modal title={t('confirmTitle')} onClose={() => setDeleting(null)} width={460}>
            <div className="alert alert-error">{t('errors').PRODUCT_HAS_SALES}</div>
            <div className="modal-actions">
              <button type="button" className="btn btn-primary" onClick={() => setDeleting(null)}>
                {t('close')}
              </button>
            </div>
          </Modal>
        ) : (
          <ConfirmDialog
            message={
              <>
                {t('confirmDeleteProduct')}
                <br />
                <strong dir="ltr">{deleting.name}</strong>
              </>
            }
            busy={deleteBusy}
            error={deleteError}
            onCancel={() => setDeleting(null)}
            onConfirm={confirmDelete}
          />
        ))}
    </main>
  )
}
