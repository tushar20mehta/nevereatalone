import { useState, useEffect, useRef } from 'react'
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'
import { Search, UtensilsCrossed, Plus, Map, List, Calendar, MapPin, ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import DinnerCard from '../components/DinnerCard'
import DinnerMap from '../components/DinnerMap'
import RecommendedDinners from '../components/RecommendedDinners'
import { isPastDinner } from '../utils/dinner'
import { useScrollProgress, useRevealOnScroll } from '../hooks/useScrollProgress'

const CUISINE_KEYS = ['all', 'italian', 'asian', 'german', 'mexican', 'indian', 'mediterranean', 'vegetarian']
// Maps translation key to English internal value stored on dinners (we keep German values in DB for backwards compat)
const CUISINE_VALUES = {
  all: 'Alle',
  italian: 'Italienisch',
  asian: 'Asiatisch',
  german: 'Deutsch',
  mexican: 'Mexikanisch',
  indian: 'Indisch',
  mediterranean: 'Mediterran',
  vegetarian: 'Vegetarisch'
}

export default function Entdecken() {
  const { t } = useTranslation()
  const [dinners, setDinners] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [activeCuisine, setActiveCuisine] = useState('all')
  const [viewMode, setViewMode] = useState('list')
  const navigate = useNavigate()
  const heroRef = useRef(null)
  const featuredRef = useRef(null)
  useScrollProgress(heroRef, { distance: 500 })
  useRevealOnScroll(featuredRef)

  useEffect(() => {
    const q = query(collection(db, 'dinners'), orderBy('createdAt', 'desc'))
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setDinners(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })))
      setLoading(false)
    }, () => setLoading(false))
    return unsubscribe
  }, [])

  const filtered = dinners.filter((d) => {
    if (isPastDinner(d)) return false
    const matchesCuisine = activeCuisine === 'all' || d.cuisine === CUISINE_VALUES[activeCuisine]
    const matchesSearch = !searchTerm ||
      d.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.location?.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesCuisine && matchesSearch
  })

  return (
    <>
      <section ref={heroRef} className="hero hero-split">
        <div className="hero-copy">
          <h1>
            {t('discover.heroTitle')}{' '}
            <span className="hero-accent">{t('discover.heroTitleItalic')}</span>
          </h1>
          <p>{t('discover.heroSubtitle')}</p>
          <div className="hero-buttons">
            <button className="btn btn-primary" onClick={() => navigate('/create')}><Plus size={18}/>{t('discover.hostDinner')}</button>
            <button className="btn btn-quiet" onClick={() => document.querySelector('.search-section')?.scrollIntoView({behavior:'smooth'})}>{t('discover.discoverDinner')}</button>
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="hero-table">
            <div className="hero-plate hero-plate-1" />
            <div className="hero-plate hero-plate-2" />
            <div className="hero-plate hero-plate-3" />
            <div className="hero-candle">
              <div className="hero-candle-flame" />
              <div className="hero-candle-wax" />
            </div>
            <div className="hero-chair hero-chair-empty" />
          </div>
        </div>
      </section>

      <RecommendedDinners dinners={dinners} />

      {(() => {
        const featured = dinners
          .filter((d) => !isPastDinner(d))
          .sort((a, b) => (a.date || '').localeCompare(b.date || ''))[0]
        if (!featured) return null
        return (
          <section ref={featuredRef} className="featured-section reveal">
            <div className="featured-label">Als nächstes</div>
            <button className="featured-card" onClick={() => navigate(`/dinner/${featured.id}`)}>
              <div className="featured-card-media">
                {featured.imageUrl ? (
                  <img src={featured.imageUrl} alt="" />
                ) : (
                  <div className="featured-card-media-fallback">
                    <UtensilsCrossed size={32} />
                  </div>
                )}
              </div>
              <div className="featured-card-body">
                {featured.cuisine && (
                  <span className="featured-card-cuisine">{featured.cuisine}</span>
                )}
                <h3 className="featured-card-title">{featured.title}</h3>
                <div className="featured-card-meta">
                  {featured.date && (
                    <span><Calendar size={14} />{featured.date}</span>
                  )}
                  {featured.location && (
                    <span><MapPin size={14} />{featured.location}</span>
                  )}
                </div>
                <span className="featured-card-cta">Details ansehen <ArrowRight size={14} /></span>
              </div>
            </button>
          </section>
        )
      })()}

      <section className="search-section">
        <div className="search-bar">
          <Search size={20} className="search-icon"/>
          <input type="text" placeholder={t('discover.searchPlaceholder')} value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}/>
        </div>
        <div className="filter-row">
          <div className="filter-chips">
            {CUISINE_KEYS.map((key) => (
              <button key={key} className={`chip ${activeCuisine === key ? 'active' : ''}`} onClick={() => setActiveCuisine(key)}>
                {key === 'all' ? t('discover.all') : t(`discover.cuisines.${key}`)}
              </button>
            ))}
          </div>
          <div className="view-toggle">
            <button
              className={`view-toggle-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
              aria-label={t('discover.listView')}
            >
              <List size={18} />
            </button>
            <button
              className={`view-toggle-btn ${viewMode === 'map' ? 'active' : ''}`}
              onClick={() => setViewMode('map')}
              aria-label={t('discover.mapView')}
            >
              <Map size={18} />
            </button>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="loading"><div className="spinner"/></div>
      ) : filtered.length > 0 ? (
        viewMode === 'list' ? (
          <div className="dinners-grid">{filtered.map((dinner) => (<DinnerCard key={dinner.id} dinner={dinner}/>))}</div>
        ) : (
          <div className="map-view-container">
            <DinnerMap dinners={filtered} onDinnerClick={(dinner) => navigate(`/dinner/${dinner.id}`)} />
          </div>
        )
      ) : (
        <div className="empty-state">
          <div className="empty-state-icon"><UtensilsCrossed size={32}/></div>
          <h3>{t('discover.empty')}</h3>
          <p>{t('discover.emptySubtitle')}</p>
          <button className="btn btn-primary" onClick={() => navigate('/create')}><Plus size={18}/>{t('discover.createNow')}</button>
        </div>
      )}
    </>
  )
}
