import { useEffect, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext.jsx'
import { SALE_TYPES, ORDER_STATUSES, PAYMENT_STATUSES } from '../i18n/translations.js'

const COMMISSION_RATE = 0.01
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

function today() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function initialState(sale) {
  if (!sale) {
    return {
      product_id: '',
      sale_type: 'retail',
      quantity: '1',
      price_mode: 'unit',
      unit_price: '',
      sale_price: '',
      sale_date: today(),
      delivery_date: '',
      customer_name: '',
      customer_phone: '',
      haraj_username: '',
      haraj_order_number: '',
      order_status: 'new',
      payment_status: 'unpaid',
      note: '',
    }
  }
  return {
    product_id: String(sale.product_id),
    sale_type: sale.sale_type || 'retail',
    quantity: String(sale.quantity || 1),
    price_mode: 'total',
    unit_price: sale.unit_price != null ? String(sale.unit_price) : '',
    sale_price: String(sale.sale_price),
    sale_date: sale.sale_date,
    delivery_date: sale.delivery_date || '',
    customer_name: sale.customer_name || '',
    customer_phone: sale.customer_phone || '',
    haraj_username: sale.haraj_username || '',
    haraj_order_number: sale.haraj_order_number || '',
    order_status: sale.order_status || 'new',
    payment_status: sale.payment_status || 'unpaid',
    note: sale.note || '',
  }
}

/** Calculates quantity / unit / total / commission / net from the form values. */
function computeSale(f) {
  const positive = (v) => v !== '' && Number.isFinite(Number(v)) && Number(v) > 0
  let quantity = 1
  let quantityValid = true
  let total
  let unit
  let priceValid

  if (f.sale_type === 'retail') {
    priceValid = positive(f.sale_price)
    total = priceValid ? round2(Number(f.sale_price)) : 0
    unit = total
  } else {
    const q = Number(f.quantity)
    quantityValid = f.quantity !== '' && Number.isInteger(q) && q > 0
    quantity = quantityValid ? q : 0
    if (f.price_mode === 'unit') {
      priceValid = positive(f.unit_price)
      unit = priceValid ? round2(Number(f.unit_price)) : 0
      total = quantityValid ? round2(unit * quantity) : 0
    } else {
      priceValid = positive(f.sale_price)
      total = priceValid ? round2(Number(f.sale_price)) : 0
      unit = quantityValid && priceValid ? round2(total / quantity) : 0
    }
  }
  const commission = round2(total * COMMISSION_RATE)
  return { quantity, quantityValid, unit, total, priceValid, commission, net: round2(total - commission) }
}

export default function AddSaleForm({ products, sale, onSaved, onCancel }) {
  const { t, tError, formatMoney } = useLanguage()
  const isEdit = Boolean(sale)
  const [form, setForm] = useState(() => initialState(sale))
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null) // { type, text }

  const productId = form.product_id || (products.length ? String(products[0].id) : '')
  const calc = computeSale(form)
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  useEffect(() => {
    if (message?.type !== 'success') return
    const id = setTimeout(() => setMessage(null), 3000)
    return () => clearTimeout(id)
  }, [message])

  function changeProduct(e) {
    const id = e.target.value
    const product = products.find((p) => String(p.id) === id)
    setForm((f) => {
      const next = { ...f, product_id: id }
      // Prefill the default price when the price field is still empty
      if (product?.default_price > 0) {
        if (f.sale_type === 'wholesale' && f.price_mode === 'unit' && !f.unit_price)
          next.unit_price = String(product.default_price)
        if (f.sale_type === 'retail' && !f.sale_price) next.sale_price = String(product.default_price)
      }
      return next
    })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errors = t('errors')
    if (!productId) return setMessage({ type: 'error', text: errors.INVALID_PRODUCT })
    if (!calc.quantityValid) return setMessage({ type: 'error', text: errors.INVALID_QUANTITY })
    if (!calc.priceValid) return setMessage({ type: 'error', text: errors.INVALID_PRICE })
    if (!form.sale_date) return setMessage({ type: 'error', text: errors.INVALID_DATE })

    const payload = {
      ...form,
      product_id: Number(productId),
      quantity: form.sale_type === 'retail' ? 1 : calc.quantity,
      unit_price: Number(form.unit_price) || null,
      sale_price: Number(form.sale_price) || null,
      price_mode: form.sale_type === 'retail' ? 'total' : form.price_mode,
    }

    setSaving(true)
    try {
      const saved = isEdit
        ? await window.api.updateSale(sale.id, payload)
        : await window.api.addSale(payload)
      if (!isEdit) {
        setForm((f) => ({
          ...initialState(null),
          product_id: f.product_id,
          sale_type: f.sale_type,
          price_mode: f.price_mode,
          sale_date: f.sale_date,
        }))
        setMessage({ type: 'success', text: t('saleSaved') })
      }
      onSaved?.(saved)
    } catch (err) {
      setMessage({ type: 'error', text: tError(err) })
    } finally {
      setSaving(false)
    }
  }

  const wholesale = form.sale_type === 'wholesale'

  const customerFields = (
    <div className="form">
      <div className="form-row">
        <label className="field">
          <span>{t('customerName')}</span>
          <input type="text" value={form.customer_name} onChange={set('customer_name')} />
        </label>
        <label className="field">
          <span>{t('customerPhone')}</span>
          <input type="tel" dir="ltr" lang="en" value={form.customer_phone} onChange={set('customer_phone')} />
        </label>
      </div>
      <div className="form-row">
        <label className="field">
          <span>{t('harajUsername')}</span>
          <input type="text" dir="ltr" lang="en" value={form.haraj_username} onChange={set('haraj_username')} />
        </label>
        <label className="field">
          <span>{t('harajOrderNumber')}</span>
          <input type="text" dir="ltr" lang="en" value={form.haraj_order_number} onChange={set('haraj_order_number')} />
        </label>
      </div>
      <div className="form-row">
        <label className="field">
          <span>{t('orderStatus')}</span>
          <select value={form.order_status} onChange={set('order_status')}>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t('orderStatuses')[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('paymentStatus')}</span>
          <select value={form.payment_status} onChange={set('payment_status')}>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t('paymentStatuses')[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>{t('deliveryDate')}</span>
        <input type="date" dir="ltr" lang="en" value={form.delivery_date} onChange={set('delivery_date')} />
      </label>
    </div>
  )

  const body = (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <label className="field">
        <span>{t('product')}</span>
        <select value={productId} onChange={changeProduct}>
          <option value="" disabled>
            {t('selectProduct')}
          </option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>

      <div className="field">
        <span>{t('saleType')}</span>
        <div className="segmented">
          {SALE_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              className={form.sale_type === type ? 'active' : ''}
              onClick={() => setForm((f) => ({ ...f, sale_type: type }))}
            >
              {t('saleTypes')[type]}
            </button>
          ))}
        </div>
      </div>

      {wholesale ? (
        <>
          <label className="field">
            <span>{t('quantity')}</span>
            <input
              type="number"
              min="1"
              step="1"
              dir="ltr" lang="en"
              value={form.quantity}
              onChange={set('quantity')}
              className={!calc.quantityValid ? 'invalid' : ''}
            />
          </label>
          <div className="field">
            <span>{t('priceMode')}</span>
            <div className="segmented">
              {['unit', 'total'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={form.price_mode === mode ? 'active' : ''}
                  onClick={() =>
                    setForm((f) => {
                      // Carry the currently computed value over to the newly selected input
                      const c = computeSale(f)
                      return {
                        ...f,
                        price_mode: mode,
                        unit_price: mode === 'unit' && c.unit ? String(c.unit) : f.unit_price,
                        sale_price: mode === 'total' && c.total ? String(c.total) : f.sale_price,
                      }
                    })
                  }
                >
                  {mode === 'unit' ? t('priceModeUnit') : t('priceModeTotal')}
                </button>
              ))}
            </div>
          </div>
          {form.price_mode === 'unit' ? (
            <label className="field">
              <span>{t('unitPrice')}</span>
              <input
                type="number"
                min="0"
                step="0.01"
                dir="ltr" lang="en"
                placeholder="0.00"
                value={form.unit_price}
                onChange={set('unit_price')}
                className={form.unit_price !== '' && !calc.priceValid ? 'invalid' : ''}
              />
            </label>
          ) : (
            <label className="field">
              <span>{t('totalPrice')}</span>
              <input
                type="number"
                min="0"
                step="0.01"
                dir="ltr" lang="en"
                placeholder="0.00"
                value={form.sale_price}
                onChange={set('sale_price')}
                className={form.sale_price !== '' && !calc.priceValid ? 'invalid' : ''}
              />
            </label>
          )}
        </>
      ) : (
        <label className="field">
          <span>{t('salePrice')}</span>
          <input
            type="number"
            min="0"
            step="0.01"
            dir="ltr" lang="en"
            placeholder="0.00"
            value={form.sale_price}
            onChange={set('sale_price')}
            className={form.sale_price !== '' && !calc.priceValid ? 'invalid' : ''}
          />
        </label>
      )}

      <label className="field">
        <span>{t('saleDate')}</span>
        <input type="date" dir="ltr" lang="en" value={form.sale_date} onChange={set('sale_date')} />
      </label>

      <div className="calc">
        {wholesale && (
          <>
            <div className="calc-row">
              <span>{t('unitsSold')}</span>
              <strong dir="ltr" lang="en">{calc.quantity}</strong>
            </div>
            <div className="calc-row">
              <span>{t('priceModeUnit')}</span>
              <strong dir="ltr" lang="en">{formatMoney(calc.unit)}</strong>
            </div>
          </>
        )}
        <div className="calc-row">
          <span>{t('total')}</span>
          <strong dir="ltr" lang="en">{formatMoney(calc.total)}</strong>
        </div>
        <div className="calc-row">
          <span>{t('commission')}</span>
          <strong dir="ltr" lang="en">{formatMoney(calc.commission)}</strong>
        </div>
        <div className="calc-row calc-net">
          <span>{t('net')}</span>
          <strong dir="ltr" lang="en">{formatMoney(calc.net)}</strong>
        </div>
      </div>

      {isEdit ? (
        <fieldset className="fieldset">
          <legend>{t('customerAndStatus')}</legend>
          {customerFields}
        </fieldset>
      ) : (
        <details className="details">
          <summary>{t('customerAndStatus')}</summary>
          {customerFields}
        </details>
      )}

      <label className="field">
        <span>{t('note')}</span>
        <textarea rows={2} value={form.note} onChange={set('note')} placeholder={t('notePlaceholder')} />
      </label>

      {message && <div className={`alert alert-${message.type}`}>{message.text}</div>}

      <div className="modal-actions">
        {onCancel && (
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={saving}>
            {t('cancel')}
          </button>
        )}
        <button
          type="submit"
          className="btn btn-primary btn-block"
          disabled={saving || !calc.priceValid || !calc.quantityValid}
        >
          {saving ? t('saving') : isEdit ? t('saveChanges') : t('saveSale')}
        </button>
      </div>
    </form>
  )

  if (isEdit) return body
  return (
    <section className="card">
      <h2 className="card-title">{t('addSale')}</h2>
      {products.length === 0 && <div className="alert alert-info">{t('addProductFirst')}</div>}
      {body}
    </section>
  )
}
