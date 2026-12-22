import { useState, useEffect } from 'react'
import { collection, query, where, orderBy, onSnapshot, doc, getDoc, updateDoc, arrayRemove, getDocs } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../context/AuthContext'
import { Plus, UtensilsCrossed, Trash2, X, ChevronDown, ChevronUp, Clock } from 'lucide-react'
import { useNavigate, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import LoginGate from '../components/LoginGate'
import { isPastDinner, parseDinnerDate, dinnerTime, isRestaurant, CUISINE_KEY_BY_VALUE } from '../utils/dinner'
import { isOpenWish } from '../utils/wishes'
import { removeDinner, forgetNeeds } from '../utils/remove'
import Seats from '../components/Seats'
import { DishImage, dishOf } from '../components/Dish'
import { Loading, LoadError } from '../components/PageStatus'

export default function MeineDinner() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState('hosted')
  const [timeTab, setTimeTab] = useState('upcoming')
  const [hostedDinners, setHostedDinners] = useState([])
  const [joinedDinners, setJoinedDinners] = useState([])
  const [savedDinners, setSavedDinners] = useState([])
  const [savedState, setSavedState] = useState('loading')
  const [loading, setLoading] = useState(true)
  const [expandedDinner, setExpandedDinner] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [deletingPast, setDeletingPast] = useState(false)
  const [guestNames, setGuestNames] = useState({})
  const [openWishes, setOpenWishes] = useState({})
  const isDemo = import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')

  // Names for the guest list of the dinner that is open, so a host never removes "Gast 2".
  useEffect(() => {
    if (!expandedDinner) return
    const dinner = hostedDinners.find((d) => d.id === expandedDinner)
    const missing = (dinner?.guests || []).filter((uid) => !(uid in guestNames))
    if (missing.length === 0) return
    let cancelled = false
    const load = async () => {
      const found = {}
      if (import.meta.env.DEV && isDemo) {
        const m = await import('../dev/demoDinners')
        missing.forEach((uid) => { found[uid] = m.demoProfiles[uid]?.displayName || '' })
      } else {
        for (const uid of missing) {
          try {
            const snap = await getDoc(doc(db, 'users', uid))
            found[uid] = snap.exists() ? (snap.data().displayName || '') : ''
          } catch {
            found[uid] = ''
          }
        }
      }
      if (!cancelled) setGuestNames((prev) => ({ ...prev, ...found }))
    }
    load()
    return () => { cancelled = true }
  }, [expandedDinner, hostedDinners])

  useEffect(() => {
    if (!user) { setLoading(false); return }
    // Dev only: /my-dinners?demo&as=guest shows example rows. Stripped from production builds.
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')) {
      import('../dev/demoDinners').then((m) => {
        if (new URLSearchParams(window.location.search).get('demo') === 'empty') { setSavedState('ready'); setLoading(false); return }
        const all = m.demoDinners()
        setHostedDinners([
          { ...all[1], hostId: user.uid, pendingGuests: ['p1', 'p2'] },
          { ...all.find((d) => d.kind), hostId: user.uid },
          { ...m.demoDinner('demo-3', 'past'), hostId: user.uid },
        ])
        setJoinedDinners([{ ...all[0], guests: [...all[0].guests, user.uid] }])
        setSavedDinners([all[2]])
        setSavedState('ready')
        setLoading(false)
      })
      return undefined
    }

    const unsubHosted = onSnapshot(
      query(collection(db, 'dinners'), where('hostId', '==', user.uid), orderBy('createdAt', 'desc')),
      (snap) => { setHostedDinners(snap.docs.map((d) => ({ id: d.id, ...d.data() }))); setLoading(false) }
    )

    const unsubJoined = onSnapshot(
      query(collection(db, 'dinners'), where('guests', 'array-contains', user.uid), orderBy('createdAt', 'desc')),
      (snap) => { setJoinedDinners(snap.docs.map((d) => ({ id: d.id, ...d.data() }))) }
    )

    // What was saved while browsing (Stöbern keeps the ids on the user).
    let cancelled = false
    const loadSaved = async () => {
      try {
        const me = await getDoc(doc(db, 'users', user.uid))
        const ids = me.exists() ? (me.data().likedDinners || []) : []
        const snaps = await Promise.all(ids.map((id) => getDoc(doc(db, 'dinners', id)).catch(() => null)))
        if (cancelled) return
        setSavedDinners(snaps.filter((s) => s?.exists()).map((s) => ({ id: s.id, ...s.data() })))
        setSavedState(snaps.some((s) => s === null) ? 'failed' : 'ready')
      } catch {
        if (!cancelled) setSavedState('failed')
      }
    }
    loadSaved()

    return () => { cancelled = true; unsubHosted(); unsubJoined() }
  }, [user])

  // Nobody is notified by mail, so open wishes have to show up here.
  useEffect(() => {
    const ahead = hostedDinners.filter((d) => isRestaurant(d) && !isPastDinner(d))
    if (ahead.length === 0) return undefined
    if (import.meta.env.DEV && isDemo) { setOpenWishes(Object.fromEntries(ahead.map((d) => [d.id, 1]))); return undefined }
    let cancelled = false
    Promise.all(ahead.map((d) => getDocs(collection(db, 'dinners', d.id, 'wishes'))
      .then((snap) => [d.id, snap.docs.filter((w) => isOpenWish(w.data(), d)).length])
      .catch(() => [d.id, 0])))
      .then((all) => { if (!cancelled) setOpenWishes(Object.fromEntries(all)) })
    return () => { cancelled = true }
  }, [hostedDinners])

  const handleDelete = async (dinnerId) => {
    if (!window.confirm(t('myDinners.confirmDelete'))) return
    setDeleting(dinnerId)
    try {
      await removeDinner(hostedDinners.find((d) => d.id === dinnerId) || { id: dinnerId })
    } catch (err) {
      alert(t('myDinners.deleteError'))
    }
    setDeleting(null)
  }

  const handleDeleteAllPast = async () => {
    const past = currentDinnersRaw.filter((d) => isPastDinner(d))
    if (past.length === 0) return
    if (!window.confirm(t('myDinners.confirmDeleteAll', { count: past.length }))) return
    setDeletingPast(true)
    try {
      await Promise.all(past.map((d) => removeDinner(d)))
    } catch (err) {
      alert(t('myDinners.deletePartialError'))
    }
    setDeletingPast(false)
  }

  const handleRemoveGuest = async (dinnerId, guestId, name) => {
    if (!window.confirm(t('myDinners.confirmRemoveGuest', { name }))) return
    try {
      await updateDoc(doc(db, 'dinners', dinnerId), { guests: arrayRemove(guestId) })
      forgetNeeds(dinnerId, guestId)
    } catch (err) {
      alert(t('myDinners.removeError'))
    }
  }

  const handleForget = async (dinnerId) => {
    try {
      if (!isDemo) await updateDoc(doc(db, 'users', user.uid), { likedDinners: arrayRemove(dinnerId) })
      setSavedDinners((prev) => prev.filter((d) => d.id !== dinnerId))
    } catch (err) {
      alert(t('myDinners.removeError'))
    }
  }

  if (!user) {
    return <LoginGate title={t('myDinners.loginRequired')}>{t('myDinners.loginToSee')}</LoginGate>
  }

  const currentDinnersRaw = tab === 'hosted' ? hostedDinners : tab === 'joined' ? joinedDinners : savedDinners
  const upcomingDinners = currentDinnersRaw.filter((d) => !isPastDinner(d))
  const pastDinners = currentDinnersRaw.filter((d) => isPastDinner(d))

  const locale = i18n.language === 'en' ? 'en-US' : 'de-DE'

  const renderDinnerCard = (dinner, isPast) => {
    const when = parseDinnerDate(dinner)
    const max = Number(dinner.maxGuests) || 0
    const taken = (dinner.guests || []).length
    const pending = (dinner.pendingGuests || []).length
    const open = expandedDinner === dinner.id
    return (
      <li key={dinner.id} className={`rd-row my-row${isPast ? '' : ' is-open'}`}>
        <div className="my-row-dish"><DishImage dish={dishOf(dinner)} alt="" sizes="160px" /></div>
        <div className="rd-row-day">
          {when ? (
            <>
              <span className="rd-row-wd">{when.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '')}</span>
              <span className="rd-row-date">{when.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </>
          ) : (
            <span className="rd-row-date">{dinner.date ? String(dinner.date) : ''}</span>
          )}
        </div>
        <div className="rd-row-what">
          <Link to={`/dinner/${dinner.id}`} className="rd-row-title sweep">{dinner.title}</Link>
          <p className="rd-row-meta">
            {[dinnerTime(dinner) && t('dinner.timeAt', { time: dinnerTime(dinner) }), dinner.restaurant, dinner.location, CUISINE_KEY_BY_VALUE[dinner.cuisine] ? t(`discover.cuisines.${CUISINE_KEY_BY_VALUE[dinner.cuisine]}`) : dinner.cuisine].filter(Boolean).join(' · ')}
          </p>
          {tab === 'hosted' && !isPast && pending > 0 && (
            <Link to={`/dinner/${dinner.id}`} className="my-row-pending">
              <mark>{t('myDinners.pendingCount', { count: pending })}</mark>
            </Link>
          )}
          {tab === 'hosted' && !isPast && openWishes[dinner.id] > 0 && (
            <Link to={`/dinner/${dinner.id}`} className="my-row-pending">
              <mark>{t('myDinners.wishCount', { count: openWishes[dinner.id] })}</mark>
            </Link>
          )}
        </div>
        <div className="rd-row-status">
          {isPast ? (
            <span className="rd-row-pen">{t('dinner.pastNote')}</span>
          ) : max > 0 && (
            <Seats
              max={max}
              taken={taken}
              label={t('discover.seatsLabel', { free: Math.max(0, max - taken), max })}
            />
          )}
          {tab === 'saved' && (
            <button type="button" className="my-row-toggle" onClick={() => handleForget(dinner.id)}>{t('myDinners.forget')}</button>
          )}
          {tab === 'hosted' && (
            <div className="my-row-actions">
              <button
                type="button"
                className="my-row-toggle sweep"
                aria-expanded={open}
                onClick={() => setExpandedDinner(open ? null : dinner.id)}
              >
                {t('myDinners.guests')} ({taken}/{dinner.maxGuests})
                {open ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
              </button>
              <button
                type="button"
                className="my-row-delete"
                onClick={() => handleDelete(dinner.id)}
                disabled={deleting === dinner.id}
              >
                <Trash2 size={16} aria-hidden="true" /> {deleting === dinner.id ? t('common.deleting') : t('common.delete')}
              </button>
            </div>
          )}
        </div>

        {tab === 'hosted' && open && (
          <div className="my-row-guests">
            {taken === 0 ? (
              <p>{t('myDinners.noGuests')}</p>
            ) : (
              (dinner.guests || []).map((guestId, i) => {
                const name = guestNames[guestId] || `${t('myDinners.guest')} ${i + 1}`
                return (
                  <div key={guestId} className="my-row-guest">
                    <Link to={`/profile/${guestId}`} className="my-row-guest-name sweep">{name}</Link>
                    <button type="button" className="my-row-delete" onClick={() => handleRemoveGuest(dinner.id, guestId, name)}>
                      <X size={14} aria-hidden="true" /> {t('myDinners.remove')}
                    </button>
                  </div>
                )
              })
            )}
          </div>
        )}
      </li>
    )
  }

  return (
    <div className="my-dinners-page">
      <h1>{t('myDinners.title')}</h1>
      <p>{t('myDinners.subtitle')}</p>

      <div className="my-dinners-tabs">
        <button aria-pressed={tab === 'hosted'} className={`my-dinners-tab ${tab === 'hosted' ? 'active' : ''}`} onClick={() => setTab('hosted')}>{t('myDinners.hosted')} ({hostedDinners.length})</button>
        <button aria-pressed={tab === 'joined'} className={`my-dinners-tab ${tab === 'joined' ? 'active' : ''}`} onClick={() => setTab('joined')}>{t('myDinners.joined')} ({joinedDinners.length})</button>
        <button aria-pressed={tab === 'saved'} className={`my-dinners-tab ${tab === 'saved' ? 'active' : ''}`} onClick={() => setTab('saved')}>{t('myDinners.saved')} ({savedDinners.length})</button>
      </div>

      <div className="my-dinners-tabs my-dinners-time-tabs">
        <button
          aria-pressed={timeTab === 'upcoming'}
          className={`my-dinners-tab ${timeTab === 'upcoming' ? 'active' : ''}`}
          onClick={() => setTimeTab('upcoming')}
        >
          {t('myDinners.upcomingTab')} ({upcomingDinners.length})
        </button>
        <button
          aria-pressed={timeTab === 'past'}
          className={`my-dinners-tab ${timeTab === 'past' ? 'active' : ''}`}
          onClick={() => setTimeTab('past')}
        >
          {t('myDinners.pastTab')} ({pastDinners.length})
        </button>
      </div>

      {loading ? (
        <Loading />
      ) : (() => {
        const visibleDinners = timeTab === 'upcoming' ? upcomingDinners : pastDinners
        if (tab === 'saved' && savedState === 'loading') return <Loading />
        if (tab === 'saved' && savedState === 'failed' && visibleDinners.length === 0) return <LoadError />
        if (visibleDinners.length === 0) {
          if (timeTab === 'past') {
            return (
              <div className="empty-state">
                <div className="empty-state-icon"><Clock size={32} /></div>
                <h3>{t('myDinners.noPast')}</h3>
              </div>
            )
          }
          return (
            <div className="empty-state">
              <div className="empty-state-icon"><UtensilsCrossed size={32} /></div>
              <h3>{tab === 'hosted' ? t('myDinners.noHosted') : tab === 'joined' ? t('myDinners.noJoined') : t('myDinners.noSaved')}</h3>
              <p>{tab === 'hosted' ? t('myDinners.createFirst') : tab === 'joined' ? t('myDinners.discoverNearby') : t('myDinners.saveHint')}</p>
              <button className="btn btn-primary" onClick={() => navigate(tab === 'hosted' ? '/create' : tab === 'joined' ? '/' : '/stöbern')}>
                {tab === 'hosted' && <Plus size={18} aria-hidden="true" />}{tab === 'hosted' ? t('myDinners.createDinner') : tab === 'joined' ? t('myDinners.discoverDinner') : t('navbar.browse')}
              </button>
            </div>
          )
        }
        return (
          <div className="my-rows">
            {timeTab === 'past' && tab === 'hosted' && pastDinners.length > 0 && (
              <div className="past-dinners-header">
                <button
                  className="btn-delete-all-past"
                  onClick={handleDeleteAllPast}
                  disabled={deletingPast}
                >
                  <Trash2 size={16} />
                  {deletingPast ? t('myDinners.deletingPast') : t('myDinners.deleteAllPast')}
                </button>
              </div>
            )}
            <ol className="rd-list">
              {visibleDinners.map((dinner) => renderDinnerCard(dinner, timeTab === 'past'))}
            </ol>
          </div>
        )
      })()}
    </div>
  )
}
