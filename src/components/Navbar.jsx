import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { UtensilsCrossed, LogOut, Globe, Menu, X, MessageCircleQuestion, MessageCircleOff } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import LoginModal from './LoginModal'
import { switchGuide, useGuideOff } from './Guide'

// One definition for the desktop row and the mobile menu.
const NAV_ITEMS = [
  { to: '/', label: 'navbar.discover' },
  { to: '/stöbern', label: 'navbar.browse' },
  { to: '/running-dinner', label: 'navbar.runningDinner' },
  { to: '/create', label: 'navbar.host', inMenuOnly: true },
  { to: '/my-dinners', label: 'navbar.myDinners' },
]

export default function Navbar() {
  const { t, i18n } = useTranslation()
  const { user, profilePhoto, logout } = useAuth()
  const [showLogin, setShowLogin] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [langOpen, setLangOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const guideOff = useGuideOff()
  const menuRef = useRef(null)
  const langRef = useRef(null)

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
      if (langRef.current && !langRef.current.contains(e.target)) {
        setLangOpen(false)
      }
    }
    function handleKey(e) {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        setLangOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [])

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng)
    localStorage.setItem('language', lng)
    setLangOpen(false)
  }

  return (
    <>
      <nav className="navbar">
        <div className="navbar-inner">
          <NavLink to="/" className="navbar-logo" aria-label="Never Eat Alone">
            <span className="navbar-logo-icon">
              <UtensilsCrossed size={20} aria-hidden="true" />
            </span>
            <span className="navbar-logo-text">Never Eat Alone</span>
          </NavLink>

          <div className="navbar-links">
            {NAV_ITEMS.filter((item) => !item.inMenuOnly).map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => `navbar-link sweep ${isActive ? 'active' : ''}`}>
                {t(item.label)}
              </NavLink>
            ))}
          </div>

          <div className="navbar-right">
            {/* On phones this sits in the menu instead. */}
            <button
              type="button"
              className="language-btn guide-btn"
              role="switch"
              aria-checked={!guideOff}
              aria-label={t('guide.name')}
              title={guideOff ? t('guide.on') : t('guide.off')}
              onClick={() => switchGuide(!guideOff)}
            >
              {guideOff ? <MessageCircleOff size={18} aria-hidden="true" /> : <MessageCircleQuestion size={18} aria-hidden="true" />}
              <span>{guideOff ? t('guide.stateOff') : t('guide.stateOn')}</span>
            </button>
            <div className="language-switcher" ref={langRef}>
              <button
                className="language-btn"
                aria-expanded={langOpen}
                onClick={() => setLangOpen(!langOpen)}
                aria-label={t('navbar.language')}
                title={t('navbar.language')}
              >
                <Globe size={18} />
                <span className="language-code">{i18n.language?.startsWith('en') ? 'EN' : 'DE'}</span>
              </button>
              {langOpen && (
                <div className="language-dropdown">
                  <button
                    className={`language-option ${i18n.language?.startsWith('de') ? 'active' : ''}`}
                    onClick={() => changeLanguage('de')}
                  >
                    Deutsch
                  </button>
                  <button
                    className={`language-option ${i18n.language?.startsWith('en') ? 'active' : ''}`}
                    onClick={() => changeLanguage('en')}
                  >
                    English
                  </button>
                </div>
              )}
            </div>
            <div className="navbar-auth">
              {user ? (
                <>
                  <div className="user-menu user-menu-clickable" onClick={() => navigate('/profile')} title={t('navbar.myProfile')}>
                    {profilePhoto ? (
                      <img src={profilePhoto} alt="" className="user-avatar" />
                    ) : (
                      <div className="user-avatar" style={{
                        background: 'var(--slip)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: 'var(--ink)', fontWeight: 800, fontSize: '0.85rem'
                      }}>
                        {user.displayName?.[0] || user.email?.[0] || '?'}
                      </div>
                    )}
                    <span className="user-name">{user.displayName || t('common.user')}</span>
                  </div>
                  <button className="btn-logout" onClick={logout} aria-label={t('common.logout')}>
                    <LogOut size={16} aria-hidden="true" />
                    <span className="logout-text">{t('common.logout')}</span>
                  </button>
                </>
              ) : (
                <button className="btn btn-outline navbar-login" onClick={() => setShowLogin(true)}>
                  {t('common.login')}
                </button>
              )}
            </div>
            <NavLink to="/create" className="btn btn-primary navbar-host">{t('discover.hostDinner')}</NavLink>
            <div className="navbar-menu-wrapper" ref={menuRef}>
              <button
                type="button"
                className="navbar-menu-btn"
                onClick={() => setMenuOpen(!menuOpen)}
                aria-expanded={menuOpen}
                aria-controls="navbar-menu"
              >
                {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
                {t('navbar.menu')}
              </button>
              {menuOpen && (
                <div className="logo-dropdown" id="navbar-menu">
                  {NAV_ITEMS.map((item) => (
                    <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => `logo-dropdown-link ${isActive ? 'active' : ''}`}>
                      {t(item.label)}
                    </NavLink>
                  ))}
                  <button type="button" className="logo-dropdown-link logo-dropdown-guide" onClick={() => { switchGuide(!guideOff); setMenuOpen(false) }}>
                    {guideOff ? t('guide.on') : t('guide.off')}
                  </button>
                  {user ? (
                    <>
                      <NavLink to="/profile" className={({ isActive }) => `logo-dropdown-link ${isActive ? 'active' : ''}`}>
                        {t('navbar.myProfile')}
                      </NavLink>
                      {/* On phones the header has no room for the logout button; it lives here instead. */}
                      <button type="button" className="logo-dropdown-link logo-dropdown-login" onClick={() => { setMenuOpen(false); logout() }}>
                        {t('common.logout')}
                      </button>
                    </>
                  ) : (
                    <button type="button" className="logo-dropdown-link logo-dropdown-login" onClick={() => { setMenuOpen(false); setShowLogin(true) }}>
                      {t('common.login')}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>
      {menuOpen && <div className="mobile-menu-overlay" onClick={() => setMenuOpen(false)} />}
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}
    </>
  )
}
