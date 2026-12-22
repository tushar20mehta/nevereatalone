import { useTranslation } from 'react-i18next'

// Loading and failed-load lines, said in words on the sheet instead of a spinner.

export function Loading({ children }) {
  const { t } = useTranslation()
  return <p className="page-status" role="status">{children || t('common.loading')}</p>
}

export function LoadError({ children }) {
  const { t } = useTranslation()
  return (
    <div className="page-status page-status-error" role="alert">
      <span>{children || t('common.loadError')}</span>
      <button type="button" className="btn btn-outline" onClick={() => window.location.reload()}>
        {t('common.reload')}
      </button>
    </div>
  )
}
