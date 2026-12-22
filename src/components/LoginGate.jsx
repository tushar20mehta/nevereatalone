import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import LoginModal from './LoginModal'

// Pages that need a login still open on the table, with the way in beside it.
export default function LoginGate({ title, children }) {
  const { t } = useTranslation()
  const [showLogin, setShowLogin] = useState(false)
  return (
    <div className="spread spread-gate">
      <div className="spread-left">
        <div className="stage">
          <img className="gate-photo" src="/images/table/people-1000.webp" srcSet="/images/table/people-1000.webp 1000w, /images/table/people-2000.webp 2000w" sizes="(max-width: 900px) 130vw, 1500px" alt={t('home.peopleAlt')} />
          <p className="stage-caption"><small>{t('home.photoNote')}</small></p>
        </div>
      </div>
      <div className="spread-right">
        <h1>{title}</h1>
        <p>{children}</p>
        <button className="btn btn-primary btn-large" onClick={() => setShowLogin(true)}>{t('common.login')}</button>
      </div>
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}
    </div>
  )
}
