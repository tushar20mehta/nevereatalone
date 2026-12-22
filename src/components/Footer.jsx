import { NavLink } from 'react-router-dom'
import { UtensilsCrossed } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-logo">
          <UtensilsCrossed size={20} aria-hidden="true" />
          Never Eat Alone
        </div>
        <div className="footer-links">
          <NavLink to="/" className="footer-link sweep">{t('footer.discover')}</NavLink>
          <NavLink to="/create" className="footer-link sweep">{t('footer.host')}</NavLink>
          <NavLink to="/my-dinners" className="footer-link sweep">{t('footer.myDinners')}</NavLink>
          <NavLink to="/running-dinner" className="footer-link sweep">{t('navbar.runningDinner')}</NavLink>
          <NavLink to="/impressum" className="footer-link sweep">{t('footer.imprint')}</NavLink>
          <NavLink to="/datenschutz" className="footer-link sweep">{t('footer.privacy')}</NavLink>
        </div>
        <span className="footer-copy"><span>&copy; {new Date().getFullYear()} Never Eat Alone</span><span>{t('home.imagesNote')}</span></span>
      </div>
    </footer>
  )
}
