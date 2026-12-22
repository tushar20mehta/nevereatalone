import { useState, useEffect } from 'react'
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove, collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Instagram } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import LoginModal from '../components/LoginModal'
import DinnerChat from '../components/DinnerChat'
import { WishToHost, HostWishes } from '../components/Wishes'
import { useHome } from '../hooks/useHome'
import { loadDetails, shareNeeds } from '../utils/account'
import { forgetNeeds } from '../utils/remove'
import { distanceKm, distanceText } from '../utils/geo'
import StarRating from '../components/StarRating'
import Seats from '../components/Seats'
import { DishStage, dishOf } from '../components/Dish'
import { Loading, LoadError } from '../components/PageStatus'
import { isPastDinner, parseDinnerDate, dinnerTime, CUISINE_KEY_BY_VALUE, isRestaurant } from '../utils/dinner'

// Dev only: /dinner/demo-1?demo[&as=guest|pending|approval|host|full|past] shows an
// example dinner without touching the database. Stripped from production builds.
function demoMode() {
  if (!import.meta.env.DEV) return null
  const q = new URLSearchParams(window.location.search)
  return q.has('demo') ? { role: q.get('as') || '' } : null
}

export default function DinnerDetail() {
  const { t, i18n } = useTranslation()
  const { id } = useParams()
  const demo = demoMode()
  // In the example, nothing is written to the database.
  const save = demo ? async () => {} : updateDoc
  const { user } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [dinner, setDinner] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [joining, setJoining] = useState(false)
  const [showLogin, setShowLogin] = useState(false)

  // Rating state
  const [myRating, setMyRating] = useState(0)
  const [myComment, setMyComment] = useState('')
  const [ratings, setRatings] = useState([])
  const [submittingRating, setSubmittingRating] = useState(false)
  const [hasRated, setHasRated] = useState(false)

  // Host & guest info state
  const [hostProfile, setHostProfile] = useState(null)
  const [guestProfiles, setGuestProfiles] = useState({})
  const [pendingProfiles, setPendingProfiles] = useState({})

  // Private street address — only loaded if the viewer is host or confirmed guest.
  const [privateStreet, setPrivateStreet] = useState('')
  const { home } = useHome()
  // For the host: what confirmed guests have chosen to share.
  const [needs, setNeeds] = useState({})

  useEffect(() => {
    if (import.meta.env.DEV && demo) {
      import('../dev/demoDinners').then((m) => {
        setDinner(m.demoDinner(id, demo.role))
        setGuestProfiles(m.demoProfiles)
        setPendingProfiles(m.demoProfiles)
        if (demo.role === 'past') setRatings(m.demoRatings)
        setLoading(false)
      })
      return
    }
    const fetchDinner = async () => {
      try {
        const snap = await getDoc(doc(db, 'dinners', id))
        if (snap.exists()) {
          setDinner({ id: snap.id, ...snap.data() })
        }
      } catch (err) {
        setLoadError(true)
      }
      setLoading(false)
    }
    fetchDinner()
  }, [id])

  // Fetch ratings
  useEffect(() => {
    const fetchRatings = async () => {
      try {
        const ratingsSnap = await getDocs(collection(db, 'dinners', id, 'ratings'))
        const ratingsData = ratingsSnap.docs.map(d => ({ id: d.id, ...d.data() }))
        setRatings(ratingsData)
        if (user) {
          const userRating = ratingsData.find(r => r.userId === user.uid)
          if (userRating) {
            setHasRated(true)
            setMyRating(userRating.stars)
            setMyComment(userRating.comment || '')
          }
        }
      } catch (err) { /* ratings collection might not exist yet */ }
    }
    if (id && !demo) fetchRatings()
  }, [id, user])

  // Fetch the private street address if the current user is host or an
  // approved guest. Firestore rules enforce this; we don't even attempt the
  // read otherwise, to avoid console errors.
  useEffect(() => {
    if (!dinner || !user || demo) { setPrivateStreet(''); return }
    const authorized = dinner.hostId === user.uid || (dinner.guests || []).includes(user.uid)
    if (!authorized) { setPrivateStreet(''); return }
    let cancelled = false
    const fetchPrivate = async () => {
      try {
        const snap = await getDoc(doc(db, 'dinners', id, 'private', 'location'))
        if (!cancelled && snap.exists()) setPrivateStreet([snap.data().street, snap.data().postalCode].filter(Boolean).join(', '))
      } catch (e) { /* not authorized or not set */ }
    }
    fetchPrivate()
    return () => { cancelled = true }
  }, [dinner?.id, dinner?.hostId, dinner?.guests, user?.uid])

  // Fetch host profile for Instagram
  useEffect(() => {
    if (!dinner?.hostId || demo) return
    const fetchHost = async () => {
      try {
        const snap = await getDoc(doc(db, 'users', dinner.hostId))
        if (snap.exists()) setHostProfile(snap.data())
      } catch (e) { /* ignore */ }
    }
    fetchHost()
  }, [dinner?.hostId])

  // Fetch guest and pending profiles
  useEffect(() => {
    if (!dinner || demo) return
    const fetchProfiles = async (uids, setter) => {
      const profiles = {}
      for (const uid of uids) {
        try {
          const snap = await getDoc(doc(db, 'users', uid))
          if (snap.exists()) {
            profiles[uid] = snap.data()
          } else {
            profiles[uid] = { displayName: t('common.user'), photoURL: '' }
          }
        } catch (e) {
          profiles[uid] = { displayName: t('common.user'), photoURL: '' }
        }
      }
      setter(profiles)
    }
    if (dinner.guests?.length) fetchProfiles(dinner.guests, setGuestProfiles)
    if (dinner.pendingGuests?.length) fetchProfiles(dinner.pendingGuests, setPendingProfiles)
  }, [dinner?.guests, dinner?.pendingGuests])

  useEffect(() => {
    if (import.meta.env.DEV && demo) { if (demo.role === 'host') import('../dev/demoDinners').then((m) => setNeeds(m.demoNeeds)); return undefined }
    if (!user || !dinner || dinner.hostId !== user.uid || !dinner.guests?.length) return undefined
    let cancelled = false
    Promise.all(dinner.guests.map((uid) => getDoc(doc(db, 'dinners', id, 'needs', uid))
      .then((snap) => [uid, snap.exists() ? snap.data().allergies || [] : []])
      .catch(() => [uid, []])))
      .then((all) => { if (!cancelled) setNeeds(Object.fromEntries(all)) })
    return () => { cancelled = true }
  }, [dinner?.guests, dinner?.hostId, user?.uid])

  // The seat is taken either way; sharing what one cannot eat must never undo it.
  // In a restaurant the host does not cook and has no need to know.
  const tellHost = async () => {
    if (demo || isRestaurant(dinner)) return
    try { await shareNeeds(id, user.uid, await loadDetails(user.uid)) } catch (e) { /* host asks at the table */ }
  }

  // Direct join (no approval needed)
  const handleJoin = async () => {
    if (!user) { setShowLogin(true); return }
    setJoining(true)
    try {
      await save(doc(db, 'dinners', id), { guests: arrayUnion(user.uid) })
      setDinner(prev => ({ ...prev, guests: [...(prev.guests || []), user.uid] }))
      tellHost()
      showToast(t('dinner.joinSuccess'), 'success')
    } catch (err) {
      showToast(t('dinner.joinError'), 'error')
    }
    setJoining(false)
  }

  // Request to join (approval needed)
  const handleRequestJoin = async () => {
    if (!user) { setShowLogin(true); return }
    setJoining(true)
    try {
      await save(doc(db, 'dinners', id), { pendingGuests: arrayUnion(user.uid) })
      setDinner(prev => ({ ...prev, pendingGuests: [...(prev.pendingGuests || []), user.uid] }))
      tellHost()
      showToast(t('dinner.requestSent'), 'success')
    } catch (err) {
      showToast(t('dinner.requestError'), 'error')
    }
    setJoining(false)
  }

  const handleLeave = async () => {
    setJoining(true)
    try {
      if (!demo) await shareNeeds(id, user.uid, null).catch(() => {})
      await save(doc(db, 'dinners', id), { guests: arrayRemove(user.uid) })
      setDinner(prev => ({ ...prev, guests: (prev.guests || []).filter(g => g !== user.uid) }))
      showToast(t('dinner.leaveSuccess'), 'info')
    } catch (err) {
      showToast(t('dinner.leaveError'), 'error')
    }
    setJoining(false)
  }

  const handleCancelRequest = async () => {
    setJoining(true)
    try {
      if (!demo) await shareNeeds(id, user.uid, null).catch(() => {})
      await save(doc(db, 'dinners', id), { pendingGuests: arrayRemove(user.uid) })
      setDinner(prev => ({ ...prev, pendingGuests: (prev.pendingGuests || []).filter(g => g !== user.uid) }))
      showToast(t('dinner.requestWithdrawn'), 'info')
    } catch (err) {
      showToast(t('dinner.withdrawError'), 'error')
    }
    setJoining(false)
  }

  // Host approves a guest
  const handleApprove = async (guestUid) => {
    try {
      await save(doc(db, 'dinners', id), {
        pendingGuests: arrayRemove(guestUid),
        guests: arrayUnion(guestUid)
      })
      setDinner(prev => ({
        ...prev,
        pendingGuests: (prev.pendingGuests || []).filter(g => g !== guestUid),
        guests: [...(prev.guests || []), guestUid]
      }))
      showToast(t('dinner.guestApproved'), 'success')
    } catch (err) {
      showToast(t('dinner.approveError'), 'error')
    }
  }

  // Host rejects a guest
  const handleReject = async (guestUid) => {
    try {
      await save(doc(db, 'dinners', id), { pendingGuests: arrayRemove(guestUid) })
      if (!demo) forgetNeeds(id, guestUid)
      setDinner(prev => ({
        ...prev,
        pendingGuests: (prev.pendingGuests || []).filter(g => g !== guestUid)
      }))
      showToast(t('dinner.requestRejected'), 'info')
    } catch (err) {
      showToast(t('dinner.rejectError'), 'error')
    }
  }

  const handleSubmitRating = async () => {
    if (!user || myRating === 0) return
    setSubmittingRating(true)
    try {
      if (!demo) await addDoc(collection(db, 'dinners', id, 'ratings'), {
        userId: user.uid,
        userName: user.displayName || t('common.anonymous'),
        stars: myRating,
        comment: myComment.trim(),
        createdAt: serverTimestamp()
      })
      setHasRated(true)
      setRatings(prev => [...prev, { userId: user.uid, userName: user.displayName || t('common.anonymous'), stars: myRating, comment: myComment.trim() }])
      showToast(t('dinner.ratingSuccess'), 'success')
    } catch (err) {
      showToast(t('dinner.ratingError'), 'error')
    }
    setSubmittingRating(false)
  }

  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))

  if (loading) return <Loading />
  if (loadError) return <LoadError />
  if (!dinner) return (
    <div className="empty-state">
      <h3>{t('dinner.notFound')}</h3>
      <button className="btn btn-primary" onClick={() => navigate('/')}>{t('dinner.toPlan')}</button>
    </div>
  )

  const isHost = user && user.uid === dinner.hostId
  const isGuest = user && (dinner.guests || []).includes(user.uid)
  const isPending = user && (dinner.pendingGuests || []).includes(user.uid)
  const guestCount = (dinner.guests || []).length
  const pendingCount = (dinner.pendingGuests || []).length
  const max = Number(dinner.maxGuests) || 0
  const free = Math.max(0, max - guestCount)
  const isFull = guestCount >= dinner.maxGuests
  const past = isPastDinner(dinner)
  const out = isRestaurant(dinner)
  const needsApproval = dinner.approvalRequired === true
  const avgRating = ratings.length > 0
    ? (ratings.reduce((sum, r) => sum + r.stars, 0) / ratings.length) : null

  const locale = i18n.language === 'en' ? 'en-US' : 'de-DE'
  const when = parseDinnerDate(dinner)
  const isToday = when && when.toDateString() === new Date().toDateString()
  const weekday = when ? (isToday ? t('discover.today') : when.toLocaleDateString(locale, { weekday: 'long' })) : ''
  const dateLine = when
    ? when.toLocaleDateString(locale, { day: 'numeric', month: 'long', ...(when.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) })
    : (dinner.date ? String(dinner.date) : '')
  const time = dinnerTime(dinner)
  const cuisineKey = CUISINE_KEY_BY_VALUE[dinner.cuisine]
  const cuisine = cuisineKey ? t(`discover.cuisines.${cuisineKey}`) : dinner.cuisine
  const street = !out && (isHost || isGuest) ? (privateStreet || dinner.address) : ''

  const person = (uid, profiles) => {
    const p = profiles[uid] || {}
    return (
      <>
        {p.photoURL ? (
          <img src={p.photoURL} alt="" className="guest-avatar" />
        ) : (
          <span className="guest-avatar guest-avatar-placeholder" aria-hidden="true">{(p.displayName || '?')[0]}</span>
        )}
        <Link to={`/profile/${uid}`} className="guest-name-link sweep">{p.displayName || t('common.user')}</Link>
      </>
    )
  }

  return (
    <div className="spread spread-detail">
      <div className="spread-left"><DishStage dishes={[]} active={dishOf(dinner)} /></div>
      <div className={`spread-right zettel${out ? ' zettel-out' : ''}`}>
      <button type="button" className="zettel-back sweep" onClick={goBack}>
        <ArrowLeft size={18} aria-hidden="true" /> {t('common.back')}
      </button>

      <header className="zettel-head">
        <p className="zettel-when">
          {weekday && <span className={`zettel-wd${isToday ? ' is-today' : ''}`}>{weekday}</span>}
          <span className="zettel-date">
            {dateLine}
            {time && <>{dateLine && ' · '}{t('dinner.timeAt', { time })}</>}
          </span>
        </p>
        <h1>{dinner.title}</h1>
        {past && <p className="zettel-pen">{t('dinner.pastNote')}</p>}
        {avgRating != null && (
          <p className="zettel-rating">
            <span className="rating-written">
              {t('dinner.ratingOf', { stars: avgRating.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })}
            </span>
            <span className="rating-count">{t('dinner.ratingCount', { count: ratings.length })}</span>
          </p>
        )}
      </header>

      <section className="zettel-seats" aria-labelledby="zettel-seats-h">
        <h2 id="zettel-seats-h" className="zettel-label">{t('discover.colSeats')}</h2>
        <div className="zettel-seats-body">
          {max > 0 && (
            <Seats
              max={max}
              taken={guestCount}
              own={Boolean(isGuest)}
              label={t('discover.seatsLabel', { free, max })}
            />
          )}
          <p className="zettel-count">
            {past
              ? t('dinner.pastSeats', { taken: guestCount, max })
              : isFull ? t('dinner.fullNote') : t('discover.seatsLabel', { free, max })}
            {isGuest && !past && <span className="zettel-own">{t('dinner.yellowIsYou')}</span>}
          </p>
        </div>

        {!past && (
          <div className="zettel-action">
            {isHost ? (
              <p className="zettel-pen">{t(out ? 'dinner.youHostOut' : 'dinner.youHost')}</p>
            ) : isGuest ? (
              <button className="btn btn-outline" data-guide="leave" onClick={handleLeave} disabled={joining}>
                {joining ? t('dinner.processing') : t('dinner.leave')}
              </button>
            ) : isPending ? (
              <>
                <p className="zettel-hint">{t('dinner.pendingLine', { name: dinner.hostName })}</p>
                <button className="btn btn-outline" data-guide="withdraw" onClick={handleCancelRequest} disabled={joining}>
                  {joining ? t('dinner.processing') : t('dinner.cancelRequest')}
                </button>
              </>
            ) : isFull ? (
              <p className="zettel-pen zettel-full">{t('discover.full')}</p>
            ) : needsApproval ? (
              <>
                <button className="btn btn-primary zettel-cta" data-guide="request" onClick={handleRequestJoin} disabled={joining}>
                  {joining ? t('dinner.processing') : t('dinner.requestJoin')}
                </button>
                <p className="zettel-hint">{t('dinner.approvalNote', { name: dinner.hostName })}</p>
              </>
            ) : (
              <button className="btn btn-primary zettel-cta" data-guide="join" onClick={handleJoin} disabled={joining}>
                {joining ? t('dinner.processing') : t('dinner.join')}
              </button>
            )}
          </div>
        )}
      </section>

      {out && !past && !isHost && <WishToHost dinner={dinner} demo={demo} onLogin={() => setShowLogin(true)} />}
      {out && !past && isHost && <HostWishes dinner={dinner} demo={demo} onMoved={(time) => setDinner((prev) => ({ ...prev, time }))} />}

      <dl className="zettel-facts">
        {(cuisine || dinner.description) && (
          <div className="zettel-fact">
            <dt>{t('discover.colWhat')}</dt>
            <dd>
              {cuisine && <span className="zettel-cuisine">{cuisine}</span>}
              {dinner.description && <p className="zettel-desc">{dinner.description}</p>}
            </dd>
          </div>
        )}
        <div className="zettel-fact">
          <dt>{t(out ? 'discover.colHostOut' : 'discover.colHost')}</dt>
          <dd>
            <Link to={`/profile/${dinner.hostId}`} className="zettel-host sweep">{dinner.hostName}</Link>
            {hostProfile?.instagram && (
              <a
                href={`https://instagram.com/${hostProfile.instagram}`}
                target="_blank"
                rel="noopener noreferrer"
                className="zettel-insta sweep"
              >
                <Instagram size={15} aria-hidden="true" /> @{hostProfile.instagram}
              </a>
            )}
          </dd>
        </div>
        {(dinner.location || street) && (
          <div className="zettel-fact">
            <dt>{t('dinner.where')}</dt>
            <dd>
              {out && <span className="zettel-restaurant">{dinner.restaurant}</span>}
              {out && <span className="zettel-street">{dinner.restaurantAddress}</span>}
              {dinner.location && <span className="zettel-place">{[dinner.location, !isHost && distanceText(t, distanceKm(home, dinner.geo))].filter(Boolean).join(', ')}</span>}
              {/* Street address is only visible to the host or confirmed guests.
                  `privateStreet` comes from the /private/location subcollection.
                  `dinner.address` is the legacy field on older dinners and is
                  shown with the same host/guest gate for backward compatibility. */}
              {street && <span className="zettel-street">{street}</span>}
              {out && (
                <a className="text-link" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${dinner.restaurantAddress} ${dinner.location}`)}`}>
                  {t('dinner.showOnMap')}
                </a>
              )}
              {!out && !isHost && !isGuest && !past && <span className="zettel-hint">{t('dinner.addressHint')}</span>}
            </dd>
          </div>
        )}
      </dl>


      {/* Host: Pending requests section */}
      {isHost && !past && pendingCount > 0 && (
        <section className="zettel-list" aria-labelledby="zettel-pending-h">
          <h2 id="zettel-pending-h" className="zettel-label">{t('dinner.pendingRequests')} ({pendingCount})</h2>
          <ul>
            {(dinner.pendingGuests || []).map(uid => (
              <li key={uid} className="zettel-row">
                <span className="zettel-person">{person(uid, pendingProfiles)}</span>
                <span className="zettel-row-actions">
                  <button className="btn btn-primary" onClick={() => handleApprove(uid)}>{t('dinner.approve')}</button>
                  <button className="btn btn-outline" onClick={() => handleReject(uid)}>{t('dinner.reject')}</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Host: Confirmed guests */}
      {isHost && !past && (
        <section className="zettel-list" aria-labelledby="zettel-guests-h">
          <h2 id="zettel-guests-h" className="zettel-label">{t('dinner.guestList')} ({guestCount})</h2>
          {guestCount === 0 ? (
            <p className="zettel-hint">{t('dinner.noGuestsYet')}</p>
          ) : (
            <ul>
              {(dinner.guests || []).map(uid => (
                <li key={uid} className="zettel-row">
                  <span className="zettel-person">{person(uid, guestProfiles)}</span>
                  {!out && needs[uid]?.length > 0 && <span className="guest-needs">{t('dinner.cannotEat', { list: needs[uid].join(', ') })}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Rating Section for past dinners */}
      {past && user && (isGuest || isHost) && (
        <section className="zettel-list rating-section" aria-labelledby="zettel-rating-h">
          <h2 id="zettel-rating-h" className="zettel-label">{t('dinner.rating')}</h2>
          {!hasRated ? (
            <div className="rating-form">
              <p>{t('dinner.howWasIt')}</p>
              <StarRating rating={myRating} onRate={setMyRating} size={28} />
              <textarea
                className="rating-comment"
                placeholder={t('dinner.optionalComment')}
                aria-label={t('dinner.optionalComment')}
                value={myComment}
                onChange={(e) => setMyComment(e.target.value)}
                rows={3}
              />
              <button className="btn btn-primary" onClick={handleSubmitRating} disabled={myRating === 0 || submittingRating}>
                {submittingRating ? t('dinner.sendingRating') : t('dinner.submitRating')}
              </button>
            </div>
          ) : (
            <div className="rating-submitted">
              <p>{t('dinner.yourRating')}</p>
              <StarRating rating={myRating} readOnly size={24} />
              {myComment && <p className="rating-my-comment">{myComment}</p>}
            </div>
          )}
          {ratings.length > 0 && (
            <div className="ratings-list">
              <h3 className="zettel-label">{t('dinner.allRatings')} ({ratings.length})</h3>
              {ratings.map((r, i) => (
                <div key={r.id || i} className="rating-item">
                  <div className="rating-item-header">
                    <strong>{r.userName}</strong>
                    <StarRating rating={r.stars} readOnly size={16} />
                  </div>
                  {r.comment && <p>{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {!past && <DinnerChat dinnerId={id} dinner={dinner} demo={Boolean(demo)} />}
      {showLogin && <LoginModal onClose={() => setShowLogin(false)}/>}
      </div>
    </div>
  )
}
