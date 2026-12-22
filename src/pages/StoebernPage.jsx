import { useState, useEffect, useRef, useCallback } from 'react'
import { collection, query, orderBy, onSnapshot, doc, updateDoc, arrayUnion, getDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useNavigate, Link } from 'react-router-dom'
import { ArrowRight, ChevronDown, Bookmark, UtensilsCrossed } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import LoginModal from '../components/LoginModal'
import Seats from '../components/Seats'
import { useHome } from '../hooks/useHome'
import { loadDetails, shareNeeds } from '../utils/account'
import { distanceKm, distanceText } from '../utils/geo'
import { DishImage, PhotoNote, dishOf } from '../components/Dish'
import { parseDinnerDate, dinnerTime, CUISINE_KEY_BY_VALUE, isRestaurant, hostText } from '../utils/dinner'

// Dev only: links from the example slips keep ?demo so the dinner page shows the example too.
const DEMO_QUERY = import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo') ? '?demo' : ''
import { Loading, LoadError } from '../components/PageStatus'

function isFutureDinner(dinner) {
  if (!dinner.date) return false
  const now = new Date()
  let dinnerDate = new Date(dinner.date)
  if (dinner.time) {
    const [hours, minutes] = dinner.time.split(':')
    dinnerDate.setHours(parseInt(hours) || 23, parseInt(minutes) || 59)
  } else {
    dinnerDate.setHours(23, 59, 59)
  }
  return dinnerDate >= now
}

export default function StoebernPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { showToast } = useToast()
  const { home } = useHome()
  const navigate = useNavigate()

  const [allDinners, setAllDinners] = useState([])
  const [cards, setCards] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const [expandedCard, setExpandedCard] = useState(null)
  const [guestProfiles, setGuestProfiles] = useState({})
  const [skippedIds, setSkippedIds] = useState([])
  const [likedIds, setLikedIds] = useState([])
  const [hostPhotos, setHostPhotos] = useState({})
  // The dinner a right-swipe asked to join; nothing is written until the visitor says yes.
  const [confirmJoin, setConfirmJoin] = useState(null)

  // Drag state
  const [dragState, setDragState] = useState({ active: false, startX: 0, startY: 0, dx: 0, dy: 0 })
  const cardRef = useRef(null)
  const animatingRef = useRef(false)
  // True once a press has turned into a drag, so releasing over the title does not follow the link.
  const movedRef = useRef(false)

  // Load user's skipped/liked arrays from Firestore
  useEffect(() => {
    if (!user) return
    const loadUserPrefs = async () => {
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid))
        if (userDoc.exists()) {
          const data = userDoc.data()
          setSkippedIds(data.skippedDinners || [])
          setLikedIds(data.likedDinners || [])
        }
      } catch (err) {
        // User doc may not exist yet
      }
    }
    loadUserPrefs()
  }, [user])

  // Load all dinners
  useEffect(() => {
    // Dev only: /stöbern?demo shows example cards. Stripped from production builds.
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')) {
      import('../dev/demoDinners').then((m) => { setAllDinners(m.demoDinners()); setGuestProfiles(m.demoProfiles); setLoading(false) })
      return undefined
    }
    const q = query(collection(db, 'dinners'), orderBy('date', 'asc'))
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const dinners = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
      setAllDinners(dinners)
      setLoading(false)
    }, () => { setLoadError(true); setLoading(false) })
    return unsubscribe
  }, [])

  // Load current profile photos for hosts from Firestore
  useEffect(() => {
    const hostIds = [...new Set(allDinners.map(d => d.hostId).filter(Boolean))]
    const missing = hostIds.filter(id => !(id in hostPhotos))
    if (missing.length === 0) return

    const fetchPhotos = async () => {
      const updates = {}
      for (const uid of missing) {
        try {
          const snap = await getDoc(doc(db, 'users', uid))
          updates[uid] = snap.exists() ? (snap.data().photoURL || '') : ''
        } catch {
          updates[uid] = ''
        }
      }
      setHostPhotos(prev => ({ ...prev, ...updates }))
    }
    fetchPhotos()
  }, [allDinners])

  // Filter dinners into swipeable cards
  useEffect(() => {
    // A full dinner has no seat to swipe for.
    const hasSeat = (d) => !(Number(d.maxGuests) > 0 && (d.guests || []).length >= Number(d.maxGuests))
    if (!user) {
      // Signed out, "next" still moves on; the skips just last for this visit.
      setCards(allDinners.filter(d => isFutureDinner(d) && hasSeat(d) && !skippedIds.includes(d.id)))
      return
    }
    const filtered = allDinners.filter(d => {
      if (!isFutureDinner(d)) return false
      if (!hasSeat(d)) return false
      if (d.hostId === user.uid) return false
      if ((d.guests || []).includes(user.uid)) return false
      if ((d.pendingGuests || []).includes(user.uid)) return false
      if (skippedIds.includes(d.id)) return false
      if (likedIds.includes(d.id)) return false
      return true
    })
    setCards(filtered)
  }, [allDinners, user, skippedIds, likedIds])

  // Load guest profiles for expanded card
  useEffect(() => {
    if (!expandedCard) return
    const dinner = cards.find(c => c.id === expandedCard)
    if (!dinner || !dinner.guests?.length) return

    const loadProfiles = async () => {
      const newProfiles = { ...guestProfiles }
      for (const uid of dinner.guests) {
        if (newProfiles[uid]) continue
        try {
          const userDoc = await getDoc(doc(db, 'users', uid))
          if (userDoc.exists()) {
            newProfiles[uid] = userDoc.data()
          }
        } catch (err) { /* skip */ }
      }
      setGuestProfiles(newProfiles)
    }
    loadProfiles()
  }, [expandedCard])

  const currentDinner = cards[0] || null

  useEffect(() => { setConfirmJoin(null) }, [currentDinner?.id])

  const saveSkipped = useCallback(async (dinnerId) => {
    if (!user || DEMO_QUERY) return
    try {
      await updateDoc(doc(db, 'users', user.uid), { skippedDinners: arrayUnion(dinnerId) })
    } catch (err) {
      // If user doc doesn't exist, create via setDoc
      const { setDoc } = await import('firebase/firestore')
      await setDoc(doc(db, 'users', user.uid), { skippedDinners: [dinnerId] }, { merge: true })
    }
  }, [user])

  const saveLiked = useCallback(async (dinnerId) => {
    if (!user || DEMO_QUERY) return
    try {
      await updateDoc(doc(db, 'users', user.uid), { likedDinners: arrayUnion(dinnerId) })
    } catch (err) {
      const { setDoc } = await import('firebase/firestore')
      await setDoc(doc(db, 'users', user.uid), { likedDinners: [dinnerId] }, { merge: true })
    }
  }, [user])

  const handleSwipeComplete = useCallback(async (direction) => {
    if (!currentDinner || animatingRef.current) return
    animatingRef.current = true

    const dinnerId = currentDinner.id

    if (direction === 'left') {
      // Skip
      setSkippedIds(prev => [...prev, dinnerId])
      saveSkipped(dinnerId)
    } else if (direction === 'right') {
      // Join / Request
      if (!user) {
        setShowLogin(true)
        animatingRef.current = false
        setDragState({ active: false, startX: 0, startY: 0, dx: 0, dy: 0 })
        return
      }
      try {
        if (currentDinner.approvalRequired) {
          if (!DEMO_QUERY) await updateDoc(doc(db, 'dinners', dinnerId), { pendingGuests: arrayUnion(user.uid) })
          showToast(t('dinner.requestSent'), 'success')
        } else {
          if (!DEMO_QUERY) await updateDoc(doc(db, 'dinners', dinnerId), { guests: arrayUnion(user.uid) })
          showToast(t('dinner.joinSuccess'), 'success')
        }
        if (!DEMO_QUERY && !isRestaurant(currentDinner)) loadDetails(user.uid).then((d) => shareNeeds(dinnerId, user.uid, d)).catch(() => {})
      } catch (err) {
        showToast(t('dinner.joinError'), 'error')
      }
      setLikedIds(prev => [...prev, dinnerId])
    } else if (direction === 'up') {
      // Favorite
      if (!user) {
        setShowLogin(true)
        animatingRef.current = false
        setDragState({ active: false, startX: 0, startY: 0, dx: 0, dy: 0 })
        return
      }
      saveLiked(dinnerId)
      setLikedIds(prev => [...prev, dinnerId])
      showToast(t('stoebern.saved'), 'success')
    }

    setTimeout(() => {
      setDragState({ active: false, startX: 0, startY: 0, dx: 0, dy: 0 })
      animatingRef.current = false
    }, 300)
  }, [currentDinner, user, saveSkipped, saveLiked, showToast])

  // Swipe animation handler
  const animateSwipe = useCallback((direction) => {
    if (animatingRef.current) return
    const offX = direction === 'left' ? -600 : direction === 'right' ? 600 : 0
    const offY = direction === 'up' ? -800 : 0
    setDragState(prev => ({ ...prev, dx: offX, dy: offY, active: false }))
    setTimeout(() => handleSwipeComplete(direction), 250)
  }, [handleSwipeComplete])

  // Touch / Mouse drag handlers
  const handleDragStart = (e) => {
    if (animatingRef.current || expandedCard) return
    if (e.target.closest?.('button')) return
    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY
    movedRef.current = false
    setDragState({ active: true, startX: clientX, startY: clientY, dx: 0, dy: 0 })
  }

  const handleDragMove = (e) => {
    if (!dragState.active || animatingRef.current) return
    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY
    if (Math.abs(clientX - dragState.startX) + Math.abs(clientY - dragState.startY) > 8) movedRef.current = true
    setDragState(prev => ({
      ...prev,
      dx: clientX - prev.startX,
      dy: clientY - prev.startY
    }))
  }

  const handleDragEnd = () => {
    if (!dragState.active || animatingRef.current) return
    const { dx, dy } = dragState
    const threshold = 100

    if (dx > threshold) {
      // A swipe is easy to do by accident, so it only asks; the answer does the joining.
      setDragState({ active: false, startX: 0, startY: 0, dx: 0, dy: 0 })
      if (user) setConfirmJoin(currentDinner.id)
      else setShowLogin(true)
    } else if (dx < -threshold) {
      animateSwipe('left')
    } else if (dy < -threshold) {
      animateSwipe('up')
    } else {
      setDragState({ active: false, startX: 0, startY: 0, dx: 0, dy: 0 })
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return ''
    const d = new Date(dateStr)
    const locale = i18n.language === 'en' ? 'en-US' : 'de-DE'
    return d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })
  }

  const getCardTransform = () => {
    const { dx, dy } = dragState
    const rotation = dx * 0.08
    return `translate(${dx}px, ${dy}px) rotate(${rotation}deg)`
  }

  const getSwipeIndicator = () => {
    const { dx, dy } = dragState
    if (dx > 60) return 'right'
    if (dx < -60) return 'left'
    if (dy < -60) return 'up'
    return null
  }

  if (loading || loadError) {
    return (
      <div className="stoebern-page">
        <div className="stoebern-header">
          <h1>{t('stoebern.title')}</h1>
        </div>
        {loading ? <Loading>{t('stoebern.loading')}</Loading> : <LoadError>{t('stoebern.loadError')}</LoadError>}
      </div>
    )
  }

  const expanded = Boolean(currentDinner) && expandedCard === currentDinner.id
  const slip = currentDinner ? (() => {
    const locale = i18n.language === 'en' ? 'en-US' : 'de-DE'
    const when = parseDinnerDate(currentDinner)
    const isToday = Boolean(when) && when.toDateString() === new Date().toDateString()
    const max = Number(currentDinner.maxGuests) || 0
    const taken = (currentDinner.guests || []).length
    const time = dinnerTime(currentDinner)
    const cuisineKey = CUISINE_KEY_BY_VALUE[currentDinner.cuisine]
    const long = (currentDinner.description || '').length > 100
    // Cut at the last whole word inside the first 100 characters.
    const short = long ? (currentDinner.description.slice(0, 100).replace(/\s+\S*$/, '') || currentDinner.description.slice(0, 100)) : ''
    const knownGuests = (currentDinner.guests || [])
      .map((uid) => [uid, guestProfiles[uid]])
      .filter(([, profile]) => profile && (profile.photoURL || profile.displayName))
    return {
      weekday: when ? (isToday ? t('discover.today') : when.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '')) : '',
      isToday,
      date: when ? when.toLocaleDateString(locale, { day: 'numeric', month: 'long' }) : (currentDinner.date ? String(currentDinner.date) : ''),
      time: time ? t('dinner.timeAt', { time }) : '',
      photo: hostPhotos[currentDinner.hostId] || currentDinner.hostPhoto || '',
      cuisine: cuisineKey ? t(`discover.cuisines.${cuisineKey}`) : currentDinner.cuisine,
      max, taken, free: Math.max(0, max - taken),
      long, short, knownGuests,
      // Signed out, guest profiles cannot be read, so there is nothing more to open.
      canExpand: long || (Boolean(user) && taken > 0),
    }
  })() : null

  return (
    <div className="stoebern-page">
      <div className="stoebern-header">
        <h1>{t('stoebern.title')}</h1>
        <p>{t('stoebern.subtitle')}</p>
      </div>

      <div className="stoebern-stack">
        {!currentDinner ? (
          <div className="stoebern-empty">
            <div className="stoebern-empty-icon"><UtensilsCrossed size={32} aria-hidden="true" /></div>
            <h2>{t('stoebern.empty')}</h2>
            <p>{t('stoebern.emptySubtitle')}</p>
            <button className="btn btn-primary" onClick={() => navigate('/')}>
              {t('stoebern.backToDiscover')}
            </button>
          </div>
        ) : (
          <>
            <div className="stoebern-deck">
            {/* The next slip lies underneath, blank side up. */}
            {cards[1] && (
              <div className="stoebern-card stoebern-card-behind" aria-hidden="true">
                <div className="slip-dish"><DishImage dish={dishOf(cards[1])} alt="" sizes="(max-width: 900px) 100vw, 560px" /></div>
              </div>
            )}

            {/* Active slip: one entry off the plan */}
            <article
              ref={cardRef}
              className={`stoebern-card stoebern-card-active ${isRestaurant(currentDinner) ? 'slip-out ' : ''}${expanded ? 'stoebern-card-expanded' : ''}`}
              style={{
                transform: expanded ? 'none' : getCardTransform(),
                transition: dragState.active ? 'none' : 'transform 0.35s cubic-bezier(0.4, 0, 0.2, 1)'
              }}
              onMouseDown={!expanded ? handleDragStart : undefined}
              onMouseMove={!expanded ? handleDragMove : undefined}
              onMouseUp={!expanded ? handleDragEnd : undefined}
              onMouseLeave={!expanded && dragState.active ? handleDragEnd : undefined}
              onTouchStart={!expanded ? handleDragStart : undefined}
              onTouchMove={!expanded ? handleDragMove : undefined}
              onTouchEnd={!expanded ? handleDragEnd : undefined}
            >
              {/* Swipe indicators */}
              {getSwipeIndicator() === 'right' && (
                <div className="stoebern-swipe-badge stoebern-badge-right">{t('stoebern.join')}</div>
              )}
              {getSwipeIndicator() === 'left' && (
                <div className="stoebern-swipe-badge stoebern-badge-left">{t('stoebern.skip')}</div>
              )}
              {getSwipeIndicator() === 'up' && (
                <div className="stoebern-swipe-badge stoebern-badge-up">{t('stoebern.favorite')}</div>
              )}

              <div className="slip-dish"><DishImage key={currentDinner.id} dish={dishOf(currentDinner)} eager sizes="(max-width: 900px) 100vw, 640px" /><PhotoNote dish={dishOf(currentDinner)} /></div>

              <div className="slip-when">
                {slip.weekday && <span className={`slip-wd${slip.isToday ? ' is-today' : ''}`}>{slip.weekday}</span>}
                <span className="slip-date">
                  {slip.date && <span>{slip.date}</span>}
                  {slip.date && slip.time && <span className="slip-date-sep" aria-hidden="true"> · </span>}
                  {slip.time && <span>{slip.time}</span>}
                </span>
                {slip.photo && <img className="slip-photo" src={slip.photo} alt="" draggable={false} />}
              </div>

              <div className="slip-what">
                <h2 className="slip-title">
                  <Link
                    to={`/dinner/${currentDinner.id}${DEMO_QUERY}`}
                    className="sweep"
                    draggable={false}
                    onClick={(e) => { if (movedRef.current) e.preventDefault() }}
                  >
                    {currentDinner.title}
                  </Link>
                </h2>
                {isRestaurant(currentDinner) && <p className="slip-place">{t('discover.inRestaurant', { name: currentDinner.restaurant })}</p>}
                <p className="slip-host">
                  {[hostText(t, { ...currentDinner, hostName: currentDinner.hostName || t('common.anonymous') }), currentDinner.location, distanceText(t, distanceKm(home, currentDinner.geo))].filter(Boolean).join(' · ')}
                </p>
                {(slip.cuisine || currentDinner.description) && (
                  <p className="slip-desc">
                    {slip.cuisine && <strong>{slip.cuisine}</strong>}
                    {slip.cuisine && currentDinner.description && ' · '}
                    {expanded || !slip.long ? currentDinner.description : slip.short + ' …'}
                  </p>
                )}

                {slip.max > 0 && (
                  <div className="slip-seats">
                    <Seats
                      max={slip.max}
                      taken={slip.taken}
                      label={t('discover.seatsLabel', { free: slip.free, max: slip.max })}
                    />
                    <span aria-hidden="true">{t('discover.seatsFree', { count: slip.free })}</span>
                  </div>
                )}

                {currentDinner.approvalRequired && (
                  <p className="slip-note">{t('stoebern.approvalNote', { name: currentDinner.hostName || t('common.anonymous') })}</p>
                )}

                {expanded && slip.knownGuests.length > 0 && (
                  <div className="stoebern-guest-avatars">
                    <span className="slip-guests-label">{t('stoebern.alreadyIn')}</span>
                    {slip.knownGuests.map(([uid, profile]) => (
                      <div key={uid} className="stoebern-guest-avatar" title={profile.displayName || ''}>
                        {profile.photoURL ? <img src={profile.photoURL} alt="" /> : <span>{profile.displayName?.[0]}</span>}
                      </div>
                    ))}
                  </div>
                )}

                {slip.canExpand && (
                  <button
                    type="button"
                    className="slip-more"
                    aria-expanded={expanded}
                    onClick={() => setExpandedCard(expanded ? null : currentDinner.id)}
                  >
                    <ChevronDown size={16} aria-hidden="true" className={expanded ? 'is-up' : ''} />
                    {expanded ? t('stoebern.collapse') : t('stoebern.more')}
                  </button>
                )}
              </div>
            </article>
            </div>

            {/* Action buttons */}
            {confirmJoin === currentDinner.id ? (
              <div className="stoebern-confirm" role="group" aria-labelledby="stoebern-confirm-q">
                <p id="stoebern-confirm-q" className="stoebern-confirm-q">
                  {t(`stoebern.${currentDinner.approvalRequired ? 'confirmRequest' : 'confirmJoin'}${isRestaurant(currentDinner) ? 'Out' : ''}`, { name: currentDinner.hostName || t('common.anonymous') })}
                  <span>{[slip.weekday, slip.date, slip.time].filter(Boolean).join(' · ')}</span>
                </p>
                <div className="stoebern-actions">
                  <button className="btn btn-primary" autoFocus onClick={() => { setConfirmJoin(null); animateSwipe('right') }}>
                    {currentDinner.approvalRequired ? t('stoebern.confirmYesRequest') : t('stoebern.confirmYesJoin')}
                  </button>
                  <button className="btn btn-outline" onClick={() => setConfirmJoin(null)}>
                    {t('stoebern.confirmNo')}
                  </button>
                </div>
              </div>
            ) : (
            <div className="stoebern-actions">
              <button className="btn btn-outline" onClick={() => animateSwipe('left')}>
                {t('stoebern.skipLabel')} <ArrowRight size={18} aria-hidden="true" />
              </button>
              <button className="btn btn-outline" onClick={() => animateSwipe('up')}>
                <Bookmark size={18} aria-hidden="true" /> {t('stoebern.favoriteLabel')}
              </button>
              <button className="btn btn-primary" data-guide={currentDinner.approvalRequired ? 'request' : 'join'} onClick={() => animateSwipe('right')}>
                {currentDinner.approvalRequired ? t('dinner.requestJoin') : t('dinner.join')}
              </button>
            </div>
            )}
          </>
        )}
      </div>

      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}
    </div>
  )
}
