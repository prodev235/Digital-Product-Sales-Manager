import { useLanguage } from '../i18n/LanguageContext.jsx'

export default function ProductStats({ productStats }) {
  const { t, formatMoney } = useLanguage()

  return (
    <section className="card">
      <h2 className="card-title">{t('productStats')}</h2>
      <div className="product-grid">
        {productStats.map((p) => (
          <div key={p.product_id} className="product-card">
            <h3 dir="ltr">{p.product_name}</h3>
            <dl>
              <div>
                <dt>{t('salesCountShort')}</dt>
                <dd dir="ltr">{p.total_sales}</dd>
              </div>
              <div>
                <dt>{t('units')}</dt>
                <dd dir="ltr">{p.total_units}</dd>
              </div>
              <div>
                <dt>{t('revenue')}</dt>
                <dd dir="ltr">{formatMoney(p.total_revenue)}</dd>
              </div>
              <div>
                <dt>{t('commission')}</dt>
                <dd dir="ltr">{formatMoney(p.total_commission)}</dd>
              </div>
              <div>
                <dt>{t('net')}</dt>
                <dd dir="ltr" className="strong">{formatMoney(p.total_net)}</dd>
              </div>
              <div>
                <dt>{t('averagePrice')}</dt>
                <dd dir="ltr">{formatMoney(p.average_price)}</dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
    </section>
  )
}
