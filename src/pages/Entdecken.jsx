import { useState, useEffect, useMemo, useRef } from 'react'
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'
import { Map, List } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import DinnerMap from '../components/DinnerMap'
import RecommendedDinners from '../components/RecommendedDinners'
import Seats from '../components/Seats'
import Evening from '../components/Evening'
import Film from '../components/Film'
import { DishImage, DishStage, PhotoNote, DISH_KEYS, dishOf } from '../components/Dish'
import { LoadError } from '../components/PageStatus'
import { useAuth } from '../context/AuthContext'
import { useHome } from '../hooks/useHome'
import { distanceKm, distanceText } from '../utils/geo'
import { isPastDinner, parseDinnerDate, dinnerTime, isRestaurant, hostText, CUISINE_VALUES, CUISINE_KEY_BY_VALUE } from '../utils/dinner'

const CUISINE_KEYS = ['all', 'italian', 'asian', 'german', 'mexican', 'indian', 'mediterranean', 'vegetarian']
// Dev only: links from the example dinners keep ?demo so the detail page shows the example too.
const DEMO_QUERY = import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo') ? '?demo' : ''

// Dev only: /?demo&today=YYYY-MM-DD renders the page as if it were that day.
function pageToday() {
  if (import.meta.env.DEV) {
    const m = (new URLSearchParams(window.location.search).get('today') || '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  }
  return new Date()
}

export default function Entdecken() {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'en' ? 'en-US' : 'de-DE'
  const navigate = useNavigate()
  const { user } = useAuth()
  const [dinners, setDinners] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [activeCuisine, setActiveCuisine] = useState('all')
  const [viewMode, setViewMode] = useState('list')
  const { home, postalCode, setPostalCode } = useHome()
  const [radius, setRadius] = useState('')
  const [place, setPlace] = useState('all')
  // The line on the right whose dish lies on the left; null shows the opening dish.
  const [activeLine, setActiveLine] = useState(null)
  const [patience, setPatience] = useState(false)
  const linesRef = useRef(null)

  useEffect(() => {
    // Dev only: /?demo fills the page with example dinners for visual checks.
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')) {
      // /?demo=empty shows the week without dinners, without touching the database.
      const blank = new URLSearchParams(window.location.search).get('demo') === 'empty'
      import('../dev/demoDinners').then((m) => { setDinners(blank ? [] : m.demoDinners(pageToday())); setLoading(false) })
      return undefined
    }
    const q = query(collection(db, 'dinners'), orderBy('createdAt', 'desc'))
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setDinners(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })))
      setLoading(false)
    }, () => { setLoadError(true); setLoading(false) })
    return unsubscribe
  }, [])

  // The headline depends on the dinners; wait briefly for them rather than swapping it in view.
  useEffect(() => {
    const id = setTimeout(() => setPatience(true), 1500)
    return () => clearTimeout(id)
  }, [])

  const upcoming = useMemo(() => dinners
    .filter((d) => !isPastDinner(d))
    .map((dinner) => ({ dinner, when: parseDinnerDate(dinner) }))
    .sort((a, b) => (a.when ? a.when.getTime() : Infinity) - (b.when ? b.when.getTime() : Infinity)), [dinners])

  const filtering = activeCuisine !== 'all' || place !== 'all' || searchTerm.trim() !== '' || (home && radius)
  const lines = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    return upcoming.filter(({ dinner: d }) => (
      (place === 'all' || (place === 'restaurant') === isRestaurant(d)) &&
      (activeCuisine === 'all' || d.cuisine === CUISINE_VALUES[activeCuisine]) &&
      (!term || d.title?.toLowerCase().includes(term) || d.location?.toLowerCase().includes(term) || d.restaurant?.toLowerCase().includes(term)) &&
      (!home || !radius || (distanceKm(home, d.geo) ?? Infinity) <= Number(radius))
    ))
  }, [upcoming, activeCuisine, place, searchTerm, home, radius])

  const settled = !loading || patience
  const blank = !loading && !loadError && upcoming.length === 0
  const todayKey = pageToday().toDateString()
  const dayOf = (when) => {
    if (!when) return ''
    if (when.toDateString() === todayKey) return t('discover.today')
    return when.toLocaleDateString(locale, { weekday: 'long' })
  }

  // The line closest to the reading height decides which dish lies on the left page.
  const lineCount = blank ? DISH_KEYS.length : lines.length
  useEffect(() => {
    const list = linesRef.current
    if (!list || lineCount === 0) { setActiveLine(null); return undefined }
    let frame = 0
    const pick = () => {
      frame = 0
      const rows = [...list.children]
      const at = window.innerHeight * 0.52
      if (!rows.length || rows[0].getBoundingClientRect().top > at) { setActiveLine(null); return }
      let index = 0
      rows.forEach((row, i) => { if (row.getBoundingClientRect().top <= at) index = i })
      setActiveLine(index)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(pick) }
    pick()
    window.addEventListener('scroll', schedule, { passive: true })
    return () => { window.removeEventListener('scroll', schedule); if (frame) cancelAnimationFrame(frame) }
  }, [lineCount, blank, viewMode])

  // On phones every line shows its own dish, so the page opens on the shared table instead.
  const narrow = window.matchMedia('(max-width: 900px)').matches
  const opening = narrow ? 'table' : blank || !lines.length ? 'italian' : dishOf(lines[0].dinner)
  const stageDishes = narrow ? [] : blank ? DISH_KEYS : [...new Set(lines.map((l) => dishOf(l.dinner)))]
  const shownLine = activeLine === null || narrow ? null : blank ? DISH_KEYS[activeLine] : lines[activeLine]
  const activeDish = !shownLine ? opening : blank ? shownLine : dishOf(shownLine.dinner)
  const caption = narrow ? null : !blank && lines.length > 0 && !loading
    ? (shownLine || lines[0]).dinner.title
    : DISH_KEYS.includes(activeDish) ? t(`home.dishes.${activeDish}`) : ''

  // Only a dinner at home means that someone cooks.
  const cooked = upcoming.filter((u) => !isRestaurant(u.dinner))
  const heading = cooked.some((u) => u.when && u.when.toDateString() === todayKey)
    ? t('home.heroToday')
    : cooked.length > 0 ? t('home.heroSoon') : upcoming.length > 0 ? t('home.heroOpen') : blank ? t('home.heroBlank') : t('home.heroOpen')

  const renderDinner = ({ dinner, when }, i) => {
    const max = Number(dinner.maxGuests) || 0
    const taken = (dinner.guests || []).length
    const free = Math.max(0, max - taken)
    const isFull = max > 0 && free === 0
    // Hosts and people already at the table have nothing left to ask for.
    const mine = !user ? null
      : dinner.hostId === user.uid ? 'discover.yours'
      : (dinner.guests || []).includes(user.uid) ? 'discover.youAreIn'
      : (dinner.pendingGuests || []).includes(user.uid) ? 'discover.youAsked' : null
    const cuisineKey = CUISINE_KEY_BY_VALUE[dinner.cuisine]
    const cuisine = cuisineKey ? t(`discover.cuisines.${cuisineKey}`) : dinner.cuisine
    const time = dinnerTime(dinner)
    const to = `/dinner/${dinner.id}${DEMO_QUERY}`
    return (
      <li key={dinner.id} className={`line${isRestaurant(dinner) ? ' line-out' : ''}${activeLine === i ? ' is-active' : ''}`} onMouseEnter={() => setActiveLine(i)} onFocus={() => setActiveLine(i)}>
        <Link to={to} className="line-photo" tabIndex={-1} aria-hidden="true"><DishImage dish={dishOf(dinner)} sizes="(max-width: 600px) 100vw, 45vw" alt="" /><PhotoNote dish={dishOf(dinner)} /></Link>
        <p className="line-when">
          <strong>{dayOf(when)}</strong>
          {when && <span>{when.toLocaleDateString(locale, { day: 'numeric', month: 'short' })}</span>}
          {time && <span>{t('dinner.timeAt', { time })}</span>}
        </p>
        <div className="line-what">
          <h4><Link to={to}>{dinner.title}</Link></h4>
          {isRestaurant(dinner) && <p className="line-place">{t('discover.inRestaurant', { name: dinner.restaurant })}</p>}
          <p className="line-host">{[hostText(t, dinner), dinner.location, distanceText(t, distanceKm(home, dinner.geo))].filter(Boolean).join(', ')}</p>
          {(cuisine || dinner.description) && <p className="line-desc">{[cuisine, dinner.description].filter(Boolean).join('. ')}</p>}
          <div className="line-foot">
            {max > 0 && (
              <span className="line-seats">
                <Seats max={max} taken={taken} label={t('discover.seatsLabel', { free, max })} />
                <span aria-hidden="true">{isFull ? t('discover.full') : t('discover.seatsFree', { count: free })}</span>
              </span>
            )}
            {mine && <Link to={to} className="btn btn-outline" data-guide="dinner">{t(mine)}</Link>}
            {!mine && !isFull && (
              <Link to={to} className="btn btn-primary">{dinner.approvalRequired ? t('dinner.requestJoin') : t('discover.takeSeat')}</Link>
            )}
          </div>
        </div>
      </li>
    )
  }

  const showMap = viewMode === 'map' && lines.length > 0
  const mapDinners = useMemo(() => lines.map((l) => l.dinner), [lines])

  return (
    <div className="home">
      <Film ready={settled} blank={blank} />
      <div id="entdecken" className={`spread${showMap ? ' has-map' : ''}`}>
        <div className="spread-left">
          <DishStage dishes={stageDishes} active={activeDish} caption={caption}>
            {showMap && <DinnerMap dinners={mapDinners} onDinnerClick={(dinner) => navigate(`/dinner/${dinner.id}${DEMO_QUERY}`)} />}
          </DishStage>
        </div>

        <div className="spread-right">
          <header className={`opening${settled ? ' is-settled' : ''}`}>
            <h2 className="opening-title">{heading}</h2>
            <p>{blank ? t('home.introBlank') : t('home.intro')}</p>
            <div className="opening-actions">
              {blank
                ? <Link to="/create" className="btn btn-primary btn-large">{t('discover.hostDinner')}</Link>
                : <>{!loadError && <a href="#dinners" className="btn btn-primary btn-large">{t('home.seeDinners')}</a>}<Link to="/create" className="text-link">{t('home.cookYourself')}</Link></>}
            </div>
          </header>

          <section id="dinners" className="lines-section" aria-labelledby="dinners-h">
            <h3 id="dinners-h">{blank ? t('home.cuisineTitle') : t('home.weekTitle')}</h3>

            {upcoming.length > 0 && (
              <div className="tools">
                <label className="tool tool-wide">
                  <span>{t('discover.searchLabel')}</span>
                  <input type="search" placeholder={t('discover.searchPlaceholder')} value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                </label>
                <label className="tool">
                  <span>{t('discover.placeLabel')}</span>
                  <select value={place} onChange={(e) => setPlace(e.target.value)}>
                    {['all', 'home', 'restaurant'].map((key) => <option key={key} value={key}>{t(`discover.places.${key}`)}</option>)}
                  </select>
                </label>
                <label className="tool">
                  <span>{t('discover.cuisineLabel')}</span>
                  <select value={activeCuisine} onChange={(e) => setActiveCuisine(e.target.value)}>
                    {CUISINE_KEYS.map((key) => (
                      <option key={key} value={key}>{key === 'all' ? t('discover.all') : t(`discover.cuisines.${key}`)}</option>
                    ))}
                  </select>
                </label>
                <label className="tool">
                  <span>{t('discover.yourPostcode')}</span>
                  <input type="text" inputMode="numeric" autoComplete="postal-code" maxLength={10} placeholder={t('profile.postalCodePlaceholder')} value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
                </label>
                <label className="tool">
                  <span>{t('discover.radius')}</span>
                  <select value={radius} disabled={!home} onChange={(e) => setRadius(e.target.value)}>
                    <option value="">{t('discover.anyDistance')}</option>
                    {[3, 5, 10, 25].map((km) => <option key={km} value={km}>{t('discover.upTo', { km })}</option>)}
                  </select>
                </label>
                <button type="button" className="tool-map" aria-pressed={viewMode === 'map'} onClick={() => setViewMode(viewMode === 'map' ? 'list' : 'map')}>
                  {viewMode === 'map' ? <List size={18} aria-hidden="true" /> : <Map size={18} aria-hidden="true" />}
                  {viewMode === 'map' ? t('discover.viewPlan') : t('discover.viewMap')}
                </button>
              </div>
            )}

            {loading ? (
              <p className="page-status" role="status">{t('discover.planLoading')}</p>
            ) : loadError ? (
              <LoadError>{t('discover.planError')}</LoadError>
            ) : blank ? (
              <ol className="lines lines-dishes" ref={linesRef}>
                {DISH_KEYS.map((key, i) => (
                  <li key={key} className={`line${activeLine === i ? ' is-active' : ''}`} onMouseEnter={() => setActiveLine(i)} onFocus={() => setActiveLine(i)}>
                    <Link to={`/create?cuisine=${key}`} className="line-photo" tabIndex={-1} aria-hidden="true"><DishImage dish={key} sizes="(max-width: 600px) 100vw, 45vw" alt="" /></Link>
                    <div className="line-what">
                      <h4>{t(`discover.cuisines.${key}`)}</h4>
                      <p className="line-host">{t(`home.dishes.${key}`)}</p>
                    </div>
                    <Link to={`/create?cuisine=${key}`} className="text-link">{t('home.cuisineCook')}</Link>
                  </li>
                ))}
              </ol>
            ) : lines.length === 0 ? (
              <p className="lines-none">
                {t('home.noMatch')}{' '}
                {filtering && <button type="button" className="text-link" onClick={() => { setSearchTerm(''); setActiveCuisine('all'); setPlace('all'); setRadius('') }}>{t('discover.resetFilters')}</button>}
              </p>
            ) : (
              <ol className="lines" ref={linesRef}>{lines.map(renderDinner)}</ol>
            )}
          </section>
        </div>
      </div>

      <RecommendedDinners dinners={dinners} />

      <Evening />
      <p className="how">{blank ? t('home.howBlank') : t('home.howText')}</p>

      <section className="invite">
        <div className="invite-text">
          <h2>{blank ? t('home.joinTitle') : t('home.hostTitle')}</h2>
          <p>{blank ? t('home.joinText') : t('home.hostText')}</p>
          {blank
            ? <Link to="/running-dinner" className="btn btn-large btn-light">{t('home.joinCta')}</Link>
            : <Link to="/create" className="btn btn-large btn-light">{t('discover.hostDinner')}</Link>}
          <p className="invite-out">{t('home.outText')} <Link to="/create?place=restaurant" className="text-link">{t('home.outCta')}</Link></p>
        </div>
        <div className="invite-photo">
          {blank ? (
            <img src="/images/table/people-1000.webp" srcSet="/images/table/people-1000.webp 1000w, /images/table/people-2000.webp 2000w" sizes="(max-width: 900px) 130vw, 1100px" alt={t('home.peopleAlt')} loading="lazy" decoding="async" />
          ) : (
          <img src="/images/table/cooking-700.webp" srcSet="/images/table/cooking-700.webp 700w, /images/table/cooking-1200.webp 1200w" sizes="(max-width: 900px) 100vw, 50vw" alt={t('home.hostAlt')} loading="lazy" decoding="async" />
          )}
        </div>
      </section>
    </div>
  )
}
