import { useState, useEffect, useMemo } from 'react'
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'
import { Map, List, SlidersHorizontal } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import DinnerMap from '../components/DinnerMap'
import RecommendedDinners from '../components/RecommendedDinners'
import Seats from '../components/Seats'
import { LoadError } from '../components/PageStatus'
import { isPastDinner, parseDinnerDate, dinnerTime, CUISINE_VALUES, CUISINE_KEY_BY_VALUE } from '../utils/dinner'

const CUISINE_KEYS = ['all', 'italian', 'asian', 'german', 'mexican', 'indian', 'mediterranean', 'vegetarian']
// Dev only: links from the example plan keep ?demo so the detail page shows the example too.
const DEMO_QUERY = import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo') ? '?demo' : ''

const PLAN_DAYS = 7

// Dev only: /?demo&today=YYYY-MM-DD renders the plan as if it were that day.
function planToday() {
  if (import.meta.env.DEV) {
    const m = (new URLSearchParams(window.location.search).get('today') || '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  }
  return new Date()
}

function startOfDay(date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

function dayKey(date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

// ISO 8601 calendar week
function isoWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const weekday = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - weekday + 3)
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4))
  return 1 + Math.round(((d - firstThursday) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7)
}

function isoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function formatRange(locale, from, to) {
  const fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' })
  return typeof fmt.formatRange === 'function' ? fmt.formatRange(from, to) : `${fmt.format(from)} – ${fmt.format(to)}`
}

export default function Entdecken() {
  const { t, i18n } = useTranslation()
  const locale = i18n.language || 'de'
  const [dinners, setDinners] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [activeCuisine, setActiveCuisine] = useState('all')
  const [viewMode, setViewMode] = useState('list')
  const [toolsOpen, setToolsOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    // Dev only: /?demo fills the plan with example entries for visual checks.
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')) {
      // /?demo=empty shows the blank week without touching the database.
      const blank = new URLSearchParams(window.location.search).get('demo') === 'empty'
      import('../dev/demoDinners').then((m) => { setDinners(blank ? [] : m.demoDinners(planToday())); setLoading(false) })
      return undefined
    }
    const q = query(collection(db, 'dinners'), orderBy('createdAt', 'desc'))
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setDinners(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })))
      setLoading(false)
    }, () => { setLoadError(true); setLoading(false) })
    return unsubscribe
  }, [])

  const filtering = activeCuisine !== 'all' || searchTerm.trim() !== ''
  // Nothing upcoming at all: the sheet stays, but search, filter and map have nothing to act on.
  const hasUpcoming = useMemo(() => dinners.some((d) => !isPastDinner(d)), [dinners])
  const blankWeek = !loading && !loadError && !hasUpcoming

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    return dinners.filter((d) => {
      if (isPastDinner(d)) return false
      const matchesCuisine = activeCuisine === 'all' || d.cuisine === CUISINE_VALUES[activeCuisine]
      const matchesSearch = !term ||
        d.title?.toLowerCase().includes(term) ||
        d.location?.toLowerCase().includes(term)
      return matchesCuisine && matchesSearch
    })
  }, [dinners, activeCuisine, searchTerm])

  // The plan: the next seven days as fixed lines, then anything later, then undated entries.
  const plan = useMemo(() => {
    const today = startOfDay(planToday())
    const days = Array.from({ length: PLAN_DAYS }, (_, i) => {
      const date = new Date(today)
      date.setDate(today.getDate() + i)
      return { date, key: dayKey(date), dinners: [], isToday: i === 0 }
    })
    const byKey = Object.fromEntries(days.map((d) => [d.key, d]))
    const laterByKey = {}
    const undated = []

    filtered.forEach((dinner) => {
      const when = parseDinnerDate(dinner)
      if (!when) { undated.push(dinner); return }
      const key = dayKey(when)
      if (byKey[key]) { byKey[key].dinners.push({ dinner, when }); return }
      if (!laterByKey[key]) laterByKey[key] = { date: startOfDay(when), key, dinners: [] }
      laterByKey[key].dinners.push({ dinner, when })
    })

    const byTime = (a, b) => a.when - b.when
    days.forEach((d) => d.dinners.sort(byTime))
    const later = Object.values(laterByKey).sort((a, b) => a.date - b.date)
    later.forEach((d) => d.dinners.sort(byTime))

    return { today, days, later, undated, last: days[days.length - 1].date }
  }, [filtered])

  // Exactly one free seat on the page gets circled: the first one a visitor could take.
  const circledId = useMemo(() => {
    const all = [...plan.days, ...plan.later].flatMap((d) => d.dinners.map((e) => e.dinner))
    const open = all.find((d) => Number(d.maxGuests) > (d.guests || []).length)
    return open?.id
  }, [plan])

  // The sheet runs seven days from today, so it is one calendar week only on a Monday;
  // otherwise it names both weeks it touches ("KW 52/1").
  const weekLabel = isoWeek(plan.today) === isoWeek(plan.last)
    ? String(isoWeek(plan.today))
    : `${isoWeek(plan.today)}/${isoWeek(plan.last)}`

  const weekday = (date) => date.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '')
  const shortDate = (date) => date.toLocaleDateString(locale, { day: 'numeric', month: 'numeric' })

  const renderEntry = (dinner) => {
    const max = Number(dinner.maxGuests) || 0
    const taken = (dinner.guests || []).length
    const isFull = max > 0 && taken >= max
    const cuisineKey = CUISINE_KEY_BY_VALUE[dinner.cuisine]
    const cuisine = cuisineKey ? t(`discover.cuisines.${cuisineKey}`) : dinner.cuisine
    const meta = [cuisine, dinner.description].filter(Boolean).join(' · ')
    return (
      <article key={dinner.id} className="plan-entry">
        <span className="plan-time">{dinnerTime(dinner) || '–'}</span>
        <div className="plan-what">
          <Link to={`/dinner/${dinner.id}${DEMO_QUERY}`} className="plan-name sweep">{dinner.title}</Link>
          {meta && <span className="plan-meta">{meta}</span>}
        </div>
        <p className="plan-host">
          {dinner.hostName && <span className="plan-host-name">{t('discover.planAt', { name: dinner.hostName })}</span>}
          {dinner.location && <span className="plan-host-place">{dinner.location}</span>}
        </p>
        <div className="plan-seats">
          {max > 0 && (
            <Seats
              max={max}
              taken={taken}
              circled={dinner.id === circledId}
              note={t('discover.yourSeat')}
              freeText={t('discover.seatsFree', { count: Math.max(0, max - taken) })}
              label={t('discover.seatsLabel', { free: Math.max(0, max - taken), max })}
            />
          )}
        </div>
        <div className="plan-action">
          {isFull ? (
            <span className="plan-full">{t('discover.full')}</span>
          ) : (
            <Link to={`/dinner/${dinner.id}${DEMO_QUERY}`} className="btn btn-primary">{dinner.approvalRequired ? t('dinner.requestJoin') : t('discover.takeSeat')}</Link>
          )}
        </div>
      </article>
    )
  }

  const renderDay = (day, { fixed }) => (
    <li key={day.key} className={`plan-day${day.isToday ? ' is-today' : ''}${day.dinners.length === 0 ? ' is-empty' : ''}`}>
      <div className="plan-day-name">
        <h3 className="plan-wd">{day.isToday ? t('discover.today') : weekday(day.date)}</h3>
        <span className="plan-date">{shortDate(day.date)}</span>
      </div>
      <div className="plan-entries">
        {day.dinners.length > 0 ? day.dinners.map((e) => renderEntry(e.dinner)) : fixed && (
          <p className="plan-free">
            <span className="plan-free-dash" aria-hidden="true">–</span>
            <span>
              {!blankWeek && <>{filtering ? t('discover.planNoMatch') : t('discover.planEmptyDay')}{' '}</>}
              {!filtering && <Link to={`/create?date=${isoDate(day.date)}`}>{t('discover.planCook')}</Link>}
            </span>
          </p>
        )}
      </div>
    </li>
  )

  return (
    <div className="plan">
      <header className="plan-head">
        <h1 className="plan-title">{t('discover.planTitle')}</h1>
        <p className="plan-week">
          <span className="plan-kw">{t('discover.planWeek', { week: weekLabel })}</span>
          <span className="plan-week-line">{formatRange(locale, plan.today, plan.last)}</span>
          <span className="plan-week-line">{t('discover.planWhere')}</span>
        </p>
      </header>

      <p className="plan-hook">
        {t('discover.heroTitle')} <mark>{t('discover.heroTitleItalic')}</mark>{' '}
        {t('discover.planHook')}
      </p>

      {blankWeek && (
        <p className="plan-note">
          <span className="pen">{t('discover.planAllEmpty')}</span>
          <Link to="/create" className="btn btn-primary">{t('discover.hostDinner')}</Link>
        </p>
      )}

      <RecommendedDinners dinners={dinners} />

      {!blankWeek && !loadError && (<>
      <button
        type="button"
        className="plan-tools-toggle"
        aria-expanded={toolsOpen}
        aria-controls="plan-tools"
        onClick={() => setToolsOpen(!toolsOpen)}
      >
        <SlidersHorizontal size={18} aria-hidden="true" />
        {t('discover.toolsToggle')}
      </button>

      <div id="plan-tools" className={`plan-tools${toolsOpen || filtering || viewMode === 'map' ? ' is-open' : ''}`}>
        <label className="plan-field">
          <span className="plan-field-label">{t('discover.searchLabel')}</span>
          <input
            type="search"
            placeholder={t('discover.searchPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </label>
        <label className="plan-field">
          <span className="plan-field-label">{t('discover.cuisineLabel')}</span>
          <select value={activeCuisine} onChange={(e) => setActiveCuisine(e.target.value)}>
            {CUISINE_KEYS.map((key) => (
              <option key={key} value={key}>
                {key === 'all' ? t('discover.all') : t(`discover.cuisines.${key}`)}
              </option>
            ))}
          </select>
        </label>
        {filtering && (
          <button type="button" className="plan-reset" onClick={() => { setSearchTerm(''); setActiveCuisine('all') }}>
            {t('discover.resetFilters')}
          </button>
        )}
        <div className="plan-views" role="group" aria-label={t('discover.viewLabel')}>
          <button
            type="button"
            className={`plan-view-btn sweep${viewMode === 'list' ? ' active' : ''}`}
            aria-pressed={viewMode === 'list'}
            onClick={() => setViewMode('list')}
          >
            <List size={18} aria-hidden="true" />{t('discover.viewPlan')}
          </button>
          <button
            type="button"
            className={`plan-view-btn sweep${viewMode === 'map' ? ' active' : ''}`}
            aria-pressed={viewMode === 'map'}
            onClick={() => setViewMode('map')}
          >
            <Map size={18} aria-hidden="true" />{t('discover.viewMap')}
          </button>
        </div>
      </div>
      </>)}

      {viewMode === 'map' ? (
        filtered.length > 0 ? (
          <div className="map-view-container">
            <DinnerMap dinners={filtered} onDinnerClick={(dinner) => navigate(`/dinner/${dinner.id}`)} />
          </div>
        ) : (
          <div className="plan-sheet">
            <p className="plan-status">
              {loading ? t('discover.planLoading') : t('discover.mapEmpty')}
            </p>
          </div>
        )
      ) : (
        <div className="plan-sheet">
          <div className="plan-cols" aria-hidden="true">
            <span>{t('discover.colDay')}</span>
            <span>{t('discover.colTime')}</span>
            <span>{t('discover.colWhat')}</span>
            <span>{t('discover.colHost')}</span>
            <span>{t('discover.colSeats')}</span>
            <span />
          </div>
          {loading ? (
            <p className="plan-status" role="status">{t('discover.planLoading')}</p>
          ) : loadError ? (
            <LoadError>{t('discover.planError')}</LoadError>
          ) : (
            <>
              <ol className="plan-days">
                {plan.days.map((day) => renderDay(day, { fixed: true }))}
              </ol>
              {plan.later.length > 0 && (
                <>
                  <h2 className="plan-later">{t('discover.planLater')}</h2>
                  <ol className="plan-days plan-sheet">
                    {plan.later.map((day) => renderDay(day, { fixed: false }))}
                  </ol>
                </>
              )}
              {plan.undated.length > 0 && (
                <>
                  <h2 className="plan-later">{t('discover.planUndated')}</h2>
                  <div className="plan-days plan-sheet">
                    <div className="plan-day">
                      <div className="plan-day-name" />
                      <div className="plan-entries">{plan.undated.map(renderEntry)}</div>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
