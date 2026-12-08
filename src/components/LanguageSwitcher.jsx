import { useLanguage } from '../i18n/LanguageContext.jsx'

export default function LanguageSwitcher() {
  const { lang, changeLanguage, t } = useLanguage()
  return (
    <button
      type="button"
      className="btn btn-outline lang-switch"
      onClick={() => changeLanguage(lang === 'ar' ? 'en' : 'ar')}
    >
      {t('switchTo')}
    </button>
  )
}
