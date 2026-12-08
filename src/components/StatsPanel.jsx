import { useLanguage } from '../i18n/LanguageContext.jsx'

export default function StatsPanel({ stats }) {
  const { t, formatMoney } = useLanguage()
  const s = stats ?? {}
  const hasSales = (s.total_sales ?? 0) > 0

  const items = [
    { label: t('totalSales'), value: String(s.total_sales ?? 0) },
    { label: t('totalUnits'), value: String(s.total_units ?? 0) },
    { label: t('totalRevenue'), value: formatMoney(s.total_revenue) },
    { label: t('totalCommission'), value: formatMoney(s.total_commission) },
    { label: t('totalNet'), value: formatMoney(s.total_net), highlight: true },
    { label: t('averagePrice'), value: formatMoney(s.average_price) },
    { label: t('highestSale'), value: hasSales ? formatMoney(s.max_price) : '—' },
    { label: t('lowestSale'), value: hasSales ? formatMoney(s.min_price) : '—' },
  ]

  return (
    <section className="card">
      <h2 className="card-title">{t('statistics')}</h2>
      <div className="stats-grid">
        {items.map((item) => (
          <div key={item.label} className={`stat ${item.highlight ? 'stat-highlight' : ''}`}>
            <span className="stat-label">{item.label}</span>
            <strong className="stat-value" dir="ltr">
              {item.value}
            </strong>
          </div>
        ))}
      </div>
    </section>
  )
}
