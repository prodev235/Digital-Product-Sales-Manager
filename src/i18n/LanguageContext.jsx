/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { translations, DEFAULT_LANGUAGE } from './translations.js'

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(DEFAULT_LANGUAGE)
  const [ready, setReady] = useState(() => !window.api)

  // Load the saved language from SQLite
  useEffect(() => {
    if (!window.api) return
    window.api
      .getLanguage()
      .then((saved) => setLang(saved))
      .catch((err) => console.error('Failed to load language', err))
      .finally(() => setReady(true))
  }, [])

  // Apply direction + lang attribute to the document
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])

  const changeLanguage = useCallback(async (next) => {
    setLang(next)
    try {
      await window.api?.setLanguage(next)
    } catch (err) {
      console.error('Failed to save language', err)
    }
  }, [])

  const t = useCallback((key) => translations[lang][key] ?? key, [lang])

  const tError = useCallback(
    (err) => {
      const errors = translations[lang].errors
      const code = err?.message ?? String(err)
      return errors[code] ?? errors.generic
    },
    [lang]
  )

  const formatMoney = useCallback(
    (value) =>
      `${Number(value || 0).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} SAR`,
    []
  )

  const value = useMemo(
    () => ({ lang, ready, changeLanguage, t, tError, formatMoney }),
    [lang, ready, changeLanguage, t, tError, formatMoney]
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider')
  return ctx
}
