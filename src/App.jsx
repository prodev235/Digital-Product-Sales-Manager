import { useCallback, useEffect, useState } from 'react'
import { LanguageProvider, useLanguage } from './i18n/LanguageContext.jsx'
import LanguageSwitcher from './components/LanguageSwitcher.jsx'
import AddSaleForm from './components/AddSaleForm.jsx'
import SalesList from './components/SalesList.jsx'
import StatsPanel from './components/StatsPanel.jsx'
import ProductStats from './components/ProductStats.jsx'
import ChartsPanel from './components/ChartsPanel.jsx'
import ProductsManagement from './components/ProductsManagement.jsx'
import MarketingManagement from './components/MarketingManagement.jsx'

const TABS = [
  { id: 'sales', label: 'tabSales' },
  { id: 'charts', label: 'tabCharts' },
  { id: 'products', label: 'tabProducts' },
  { id: 'marketing', label: 'tabMarketing' },
]

const loadAll = () =>
  Promise.all([
    window.api.getProducts(),
    window.api.getSales(),
    window.api.getStats(),
    window.api.getProductStats(),
    window.api.getCampaigns(),
  ])

function Dashboard() {
  const { t, ready } = useLanguage()
  const [tab, setTab] = useState('sales')
  const [products, setProducts] = useState([])
  const [sales, setSales] = useState([])
  const [stats, setStats] = useState(null)
  const [productStats, setProductStats] = useState([])
  const [campaigns, setCampaigns] = useState([])
  const [loading, setLoading] = useState(() => Boolean(window.api))
  const [error, setError] = useState(() => (window.api ? null : 'noDesktopApi'))

  // Reloads everything from SQLite; called after every add / edit / delete
  const refresh = useCallback(
    () =>
      loadAll()
        .then(([p, s, st, ps, c]) => {
          setProducts(p)
          setSales(s)
          setStats(st)
          setProductStats(ps)
          setCampaigns(c)
          setError(null)
        })
        .catch((err) => {
          console.error(err)
          setError('loadError')
        })
        .finally(() => setLoading(false)),
    []
  )

  useEffect(() => {
    if (window.api) refresh()
  }, [refresh])

  if (!ready) return null

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <h1 className="app-title">{t('appTitle')}</h1>
          <p className="app-subtitle">{t('appSubtitle')}</p>
        </div>
        <nav className="tabs" role="tablist">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`tab ${tab === item.id ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              {t(item.label)}
            </button>
          ))}
        </nav>
        <LanguageSwitcher />
      </header>

      {error && <div className="alert alert-error">{t(error)}</div>}

      {loading ? (
        <p className="empty">{t('loading')}</p>
      ) : (
        !error && (
          <>
            {tab === 'sales' && (
              <main className="layout">
                <div className="col-side">
                  <AddSaleForm products={products} onSaved={refresh} />
                </div>
                <div className="col-main">
                  <StatsPanel stats={stats} />
                  <ProductStats productStats={productStats} />
                  <SalesList sales={sales} products={products} onChanged={refresh} />
                </div>
              </main>
            )}
            {tab === 'charts' && <ChartsPanel sales={sales} products={products} />}
            {tab === 'products' && <ProductsManagement products={products} onChanged={refresh} />}
            {tab === 'marketing' && (
              <MarketingManagement campaigns={campaigns} products={products} onChanged={refresh} />
            )}
          </>
        )
      )}
    </div>
  )
}

export default function App() {
  return (
    <LanguageProvider>
      <Dashboard />
    </LanguageProvider>
  )
}
