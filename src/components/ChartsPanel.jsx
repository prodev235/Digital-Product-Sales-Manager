import { useMemo } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { useLanguage } from '../i18n/LanguageContext.jsx'

// Categorical palette in fixed order; a product's color follows the product (by its position
// in the products list), never its rank in a chart.
const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']
const OTHER_COLOR = '#9ca3af'
const TEXT = '#1f2937'
const MUTED = '#6b7280'
const GRID = '#eceef1'
const axisProps = {
  tick: { fill: MUTED, fontSize: 12 },
  axisLine: { stroke: GRID },
  tickLine: false,
}

function ChartCard({ title, empty, children, wide }) {
  const { t } = useLanguage()
  return (
    <div className={`chart-card ${wide ? 'chart-wide' : ''}`}>
      <h3>{title}</h3>
      {empty ? (
        <p className="empty">{t('noChartData')}</p>
      ) : (
        <div className="chart-body" dir="ltr">
          {children}
        </div>
      )}
    </div>
  )
}

function ChartTooltip({ active, payload, label, format }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip">
      {label !== undefined && <div className="chart-tooltip-label">{label}</div>}
      {payload.map((p) => (
        <div key={p.dataKey + p.name} className="chart-tooltip-row">
          <span className="swatch" style={{ background: p.color || p.payload?.fill }} />
          <span>{p.name}</span>
          <strong>{format(p.value)}</strong>
        </div>
      ))}
    </div>
  )
}

export default function ChartsPanel({ sales, products }) {
  const { t, formatMoney } = useLanguage()
  const count = (v) => String(v)

  const colorOf = useMemo(() => {
    const map = new Map(products.map((p, i) => [p.id, i < SERIES.length ? SERIES[i] : OTHER_COLOR]))
    return (id) => map.get(id) ?? OTHER_COLOR
  }, [products])

  const perProduct = useMemo(
    () =>
      products.map((p) => {
        const rows = sales.filter((s) => s.product_id === p.id)
        return {
          id: p.id,
          name: p.name,
          count: rows.length,
          revenue: Math.round(rows.reduce((sum, s) => sum + s.sale_price, 0) * 100) / 100,
        }
      }),
    [sales, products]
  )

  const byDate = useMemo(() => {
    const map = new Map()
    for (const s of sales) {
      const d = map.get(s.sale_date) ?? { date: s.sale_date, count: 0, revenue: 0 }
      d.count += 1
      d.revenue = Math.round((d.revenue + s.sale_price) * 100) / 100
      map.set(s.sale_date, d)
    }
    const sorted = [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
    if (sorted.length < 2) return sorted
    // Fill days without sales with zero so the time axis stays continuous (up to ~1 year)
    const day = 86400000
    const start = Date.parse(sorted[0].date + 'T00:00:00Z')
    const end = Date.parse(sorted[sorted.length - 1].date + 'T00:00:00Z')
    if ((end - start) / day > 400) return sorted
    const filled = []
    for (let ts = start; ts <= end; ts += day) {
      const date = new Date(ts).toISOString().slice(0, 10)
      filled.push(map.get(date) ?? { date, count: 0, revenue: 0 })
    }
    return filled
  }, [sales])

  const byType = useMemo(
    () =>
      ['retail', 'wholesale'].map((type, i) => {
        const rows = sales.filter((s) => s.sale_type === type)
        return {
          type,
          name: t('saleTypes')[type],
          count: rows.length,
          units: rows.reduce((sum, s) => sum + s.quantity, 0),
          revenue: Math.round(rows.reduce((sum, s) => sum + s.sale_price, 0) * 100) / 100,
          fill: SERIES[i],
        }
      }),
    [sales, t]
  )

  const pieData = perProduct.filter((p) => p.revenue > 0)
  const totalRevenue = pieData.reduce((s, p) => s + p.revenue, 0)
  const hasSales = sales.length > 0
  const barSize = 28
  const productChartHeight = Math.max(200, perProduct.length * 40 + 40)

  return (
    <section className="card">
      <h2 className="card-title">{t('charts')}</h2>
      <div className="charts-grid">
        <ChartCard title={t('chartSalesPerProduct')} empty={!hasSales}>
          <ResponsiveContainer width="100%" height={productChartHeight}>
            <BarChart data={perProduct} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid horizontal={false} stroke={GRID} />
              <XAxis type="number" allowDecimals={false} {...axisProps} />
              <YAxis type="category" dataKey="name" width={180} interval={0} {...axisProps} />
              <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} content={<ChartTooltip format={count} />} />
              <Bar dataKey="count" name={t('salesCountShort')} radius={[0, 4, 4, 0]} barSize={18}>
                {perProduct.map((p) => (
                  <Cell key={p.id} fill={colorOf(p.id)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={t('chartRevenuePerProduct')} empty={!hasSales}>
          <ResponsiveContainer width="100%" height={productChartHeight}>
            <BarChart data={perProduct} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid horizontal={false} stroke={GRID} />
              <XAxis type="number" {...axisProps} />
              <YAxis type="category" dataKey="name" width={180} interval={0} {...axisProps} />
              <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} content={<ChartTooltip format={formatMoney} />} />
              <Bar dataKey="revenue" name={t('revenue')} radius={[0, 4, 4, 0]} barSize={18}>
                {perProduct.map((p) => (
                  <Cell key={p.id} fill={colorOf(p.id)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={t('chartRevenueShare')} empty={pieData.length === 0}>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={pieData}
                dataKey="revenue"
                nameKey="name"
                innerRadius={50}
                outerRadius={85}
                paddingAngle={pieData.length > 1 ? 1 : 0}
                stroke="#ffffff"
                strokeWidth={2}
              >
                {pieData.map((p) => (
                  <Cell key={p.id} fill={colorOf(p.id)} />
                ))}
              </Pie>
              <Tooltip
                content={
                  <ChartTooltip
                    format={(v) => `${formatMoney(v)} (${Math.round((v / totalRevenue) * 100)}%)`}
                  />
                }
              />
              <Legend
                iconType="circle"
                iconSize={9}
                wrapperStyle={{ fontSize: 12 }}
                formatter={(name, entry) => (
                  <span style={{ color: TEXT }}>
                    {name} — {Math.round((entry.payload.revenue / totalRevenue) * 100)}%
                  </span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={t('chartRetailVsWholesale')} empty={!hasSales}>
          <div className="chart-pair">
            <div>
              <div className="chart-sub">{t('salesCountShort')}</div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={byType} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={GRID} />
                  <XAxis dataKey="name" {...axisProps} />
                  <YAxis allowDecimals={false} {...axisProps} />
                  <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} content={<ChartTooltip format={count} />} />
                  <Bar dataKey="count" name={t('salesCountShort')} radius={[4, 4, 0, 0]} barSize={barSize}>
                    {byType.map((d) => (
                      <Cell key={d.type} fill={d.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div>
              <div className="chart-sub">{t('revenue')}</div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={byType} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={GRID} />
                  <XAxis dataKey="name" {...axisProps} />
                  <YAxis {...axisProps} />
                  <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} content={<ChartTooltip format={formatMoney} />} />
                  <Bar dataKey="revenue" name={t('revenue')} radius={[4, 4, 0, 0]} barSize={barSize}>
                    {byType.map((d) => (
                      <Cell key={d.type} fill={d.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </ChartCard>

        <ChartCard title={t('chartSalesOverTime')} empty={!hasSales} wide>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={byDate} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="date" {...axisProps} />
              <YAxis allowDecimals={false} {...axisProps} />
              <Tooltip cursor={{ stroke: MUTED, strokeDasharray: '3 3' }} content={<ChartTooltip format={count} />} />
              <Line
                type="monotone"
                dataKey="count"
                name={t('salesCountShort')}
                stroke={SERIES[0]}
                strokeWidth={2}
                dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={t('chartRevenueOverTime')} empty={!hasSales} wide>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={byDate} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="date" {...axisProps} />
              <YAxis {...axisProps} />
              <Tooltip
                cursor={{ stroke: MUTED, strokeDasharray: '3 3' }}
                content={<ChartTooltip format={formatMoney} />}
              />
              <Line
                type="monotone"
                dataKey="revenue"
                name={t('revenue')}
                stroke={SERIES[0]}
                strokeWidth={2}
                dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </section>
  )
}
