import { useState, useEffect, useRef } from 'react'
import { doc, getDoc, setDoc, deleteDoc, updateDoc, collection, query, where, getDocs, arrayRemove, collectionGroup } from 'firebase/firestore'
import { deleteUser, GoogleAuthProvider, reauthenticateWithPopup } from 'firebase/auth'
import { db, auth } from '../firebase'
import { useAuth } from '../context/AuthContext'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import LoginGate from '../components/LoginGate'
import { useTranslation } from 'react-i18next'
import { DishImage, DishStage, dishOf } from '../components/Dish'
import { CUISINE_KEY_BY_VALUE, CUISINE_VALUES, isPastDinner, parseDinnerDate, formatDinnerDate, isRestaurant } from '../utils/dinner'
import { COUNTRY_CODES } from '../utils/countries'
import { withdrawAllWishes } from '../utils/wishes'
import { removeDinner, removeOwnWords } from '../utils/remove'
import { PRIVATE_FIELDS, ensureAccount, loadDetails, saveProfile, shareNeeds } from '../utils/account'
import { locatePostcode } from '../utils/geo'
import { Loading, LoadError } from '../components/PageStatus'

export default function ProfilePage() {
  const { t, i18n } = useTranslation()
  const { uid } = useParams()
  const { user, updateProfilePhoto } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)

  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [hostedDinners, setHostedDinners] = useState([])
  const [avgRating, setAvgRating] = useState(null)
  const [totalRatings, setTotalRatings] = useState(0)
  const [form, setForm] = useState({ bio: '', city: '', cuisines: [], instagram: '', postalCode: '', country: 'DE', allergies: '', shareAllergies: false })
  // Postcode and allergies: only ever loaded for one's own profile.
  const [details, setDetails] = useState(null)
  // Editing without them would save empty fields over the real ones.
  const [detailsMissing, setDetailsMissing] = useState(false)

  const profileUid = uid || user?.uid
  const isOwnProfile = user && profileUid === user.uid

  useEffect(() => {
    if (!profileUid) { setLoading(false); return }
    // Dev only: /profile?demo&as=me shows an example profile without touching the database.
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')) {
      import('../dev/demoDinners').then((m) => {
        setProfile(m.demoProfile)
        if (isOwnProfile) setDetails(m.demoDetails)
        setForm({ bio: m.demoProfile.bio, city: m.demoProfile.city, cuisines: m.demoProfile.cuisinePreferences, instagram: m.demoProfile.instagram, postalCode: '13353', country: 'DE', allergies: 'Haselnüsse', shareAllergies: true })
        setHostedDinners([m.demoDinners()[1], { ...m.demoDinners()[3], date: '2026-11-20' }])
        setAvgRating('4.5'); setTotalRatings(6); setLoading(false)
      })
      return
    }

    const fetchProfile = async () => {
      try {
        const snap = await getDoc(doc(db, 'users', profileUid))
        if (snap.exists()) {
          const data = snap.data()
          setProfile(data)
          let own = null
          if (isOwnProfile) {
            try { own = await loadDetails(profileUid, data) } catch (e) { setDetailsMissing(true) }
            setDetails(own)
          }
          setForm({
            bio: data.bio || '',
            city: data.city || '',
            cuisines: data.cuisinePreferences || [],
            instagram: data.instagram || '',
            postalCode: own?.postalCode || '',
            country: own?.country || 'DE',
            allergies: (own?.allergies || []).join(', '),
            shareAllergies: Boolean(own?.shareAllergies)
          })
        } else if (isOwnProfile) {
          const fresh = await ensureAccount(user)
          setProfile(fresh)
          setDetails(await loadDetails(profileUid, fresh))
        }

        // Fetch hosted dinners
        const hostedSnap = await getDocs(query(collection(db, 'dinners'), where('hostId', '==', profileUid)))
        const hosted = hostedSnap.docs.map(d => ({ id: d.id, ...d.data() }))
        setHostedDinners(hosted)

        // Calculate average rating across all hosted dinners
        let allRatings = []
        for (const dinner of hosted) {
          try {
            const ratingsSnap = await getDocs(collection(db, 'dinners', dinner.id, 'ratings'))
            ratingsSnap.docs.forEach(r => allRatings.push(r.data().stars))
          } catch (e) { /* no ratings */ }
        }
        if (allRatings.length > 0) {
          setAvgRating((allRatings.reduce((a, b) => a + b, 0) / allRatings.length).toFixed(1))
          setTotalRatings(allRatings.length)
        }
      } catch (err) {
        console.error('Profile fetch error:', err)
      }
      setLoading(false)
    }
    fetchProfile()
  }, [profileUid, user])

  const compressImage = (file) => {
    return new Promise((resolve, reject) => {
      const img = new Image()
      const url = URL.createObjectURL(file)
      img.onload = () => {
        URL.revokeObjectURL(url)
        const canvas = document.createElement('canvas')
        const maxSize = 200
        let width = img.width
        let height = img.height
        if (width > height) {
          if (width > maxSize) { height = Math.round(height * maxSize / width); width = maxSize }
        } else {
          if (height > maxSize) { width = Math.round(width * maxSize / height); height = maxSize }
        }
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', 0.7))
      }
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image could not be loaded')) }
      img.src = url
    })
  }

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file || !user) return

    if (!file.type.startsWith('image/')) {
      showToast(t('profile.pickImage'), 'error')
      return
    }

    setUploading(true)
    try {
      const base64 = await compressImage(file)
      await setDoc(doc(db, 'users', user.uid), { photoURL: base64 }, { merge: true })
      setProfile(prev => ({ ...prev, photoURL: base64 }))
      updateProfilePhoto(base64)
      showToast(t('profile.photoUpdated'), 'success')
    } catch (err) {
      console.error('Upload error:', err)
      showToast(t('profile.photoUploadError'), 'error')
    }
    setUploading(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleDeletePhoto = async () => {
    if (!user) return
    setUploading(true)
    try {
      await setDoc(doc(db, 'users', user.uid), { photoURL: '' }, { merge: true })
      setProfile(prev => ({ ...prev, photoURL: '' }))
      updateProfilePhoto(null)
      showToast(t('profile.photoRemoved'), 'success')
    } catch (err) {
      console.error('Delete error:', err)
      showToast(t('profile.photoRemoveError'), 'error')
    }
    setUploading(false)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!user) return
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')) { setEditing(false); return }
    setSaving(true)
    try {
      const postalCode = form.postalCode.trim()
      const nextDetails = {
        postalCode,
        country: form.country,
        geo: postalCode ? await locatePostcode(postalCode, form.country) : null,
        allergies: form.allergies.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20),
        shareAllergies: form.shareAllergies
      }
      const publicPart = {
        bio: form.bio.trim(),
        city: form.city.trim(),
        cuisinePreferences: form.cuisines,
        instagram: form.instagram.trim().replace(/^@/, ''),
        displayName: profile?.displayName || user.displayName || ''
      }
      await saveProfile(user.uid, publicPart, nextDetails, profile || {})
      setDetails(nextDetails)
      setProfile((prev) => ({ ...Object.fromEntries(Object.entries(prev || {}).filter(([k]) => !PRIVATE_FIELDS.includes(k))), ...publicPart }))

      // Hosts of the dinners ahead get the new answer, or lose the old one.
      const joined = await getDocs(query(collection(db, 'dinners'), where('guests', 'array-contains', user.uid)))
      await Promise.all(joined.docs.filter((d) => !isPastDinner(d.data()) && !isRestaurant(d.data())).map((d) => shareNeeds(d.id, user.uid, nextDetails).catch(() => {})))

      setEditing(false)
      showToast(postalCode && !nextDetails.geo ? t('profile.savedNoPlace') : t('profile.profileSaved'), 'success')
    } catch (err) {
      console.error('Save profile error:', err)
      showToast(t('profile.saveError'), 'error')
    }
    setSaving(false)
  }

  const handleDeleteAccount = async () => {
    if (!user) return
    setDeleting(true)
    try {
      const uid = user.uid

      // 1. Delete all dinners hosted by this user
      const hostedSnap = await getDocs(query(collection(db, 'dinners'), where('hostId', '==', uid)))
      for (const d of hostedSnap.docs) {
        await removeDinner({ id: d.id, ...d.data() })
      }
      await withdrawAllWishes(uid)

      // 2. Take back what they wrote and shared as a guest, then their seat or request
      const guestSnap = await getDocs(query(collection(db, 'dinners'), where('guests', 'array-contains', uid)))
      for (const d of guestSnap.docs) {
        await removeOwnWords(d.id, uid)
        await deleteDoc(doc(db, 'dinners', d.id, 'needs', uid)).catch(() => {})
        await updateDoc(d.ref, { guests: arrayRemove(uid) })
      }
      const pendingSnap = await getDocs(query(collection(db, 'dinners'), where('pendingGuests', 'array-contains', uid)))
      for (const d of pendingSnap.docs) {
        await deleteDoc(doc(db, 'dinners', d.id, 'needs', uid)).catch(() => {})
        await updateDoc(d.ref, { pendingGuests: arrayRemove(uid) })
      }

      // 3. Delete running dinner teams where user is member
      const allEventsSnap = await getDocs(collection(db, 'runningDinners'))
      for (const event of allEventsSnap.docs) {
        const teamsSnap = await getDocs(collection(db, 'runningDinners', event.id, 'teams'))
        for (const team of teamsSnap.docs) {
          const data = team.data()
          if (data.member1Id === uid || data.member2Id === uid) {
            await deleteDoc(doc(team.ref, 'private', 'contact')).catch(() => {})
            await deleteDoc(doc(team.ref, 'private', 'route')).catch(() => {})
            await deleteDoc(team.ref)
          }
        }
      }

      // 4. Delete running dinner events organized by this user
      const organizedSnap = await getDocs(query(collection(db, 'runningDinners'), where('organizerId', '==', uid)))
      for (const d of organizedSnap.docs) {
        // Delete all teams in this event first
        const teamsSnap = await getDocs(collection(db, 'runningDinners', d.id, 'teams'))
        for (const team of teamsSnap.docs) {
          await deleteDoc(doc(team.ref, 'private', 'contact')).catch(() => {})
          await deleteDoc(doc(team.ref, 'private', 'route')).catch(() => {})
          await deleteDoc(team.ref)
        }
        await deleteDoc(d.ref)
      }

      // 5. Delete private details, then the user document
      await deleteDoc(doc(db, 'users', uid, 'private', 'details'))
      await deleteDoc(doc(db, 'users', uid, 'private', 'address'))
      await deleteDoc(doc(db, 'users', uid))

      // 6. Try deleting Auth account directly (works if login is recent enough)
      try {
        await deleteUser(auth.currentUser)
      } catch (authErr) {
        if (authErr.code !== 'auth/requires-recent-login') throw authErr

        // 7. Login not recent enough — try re-auth via popup
        try {
          const provider = new GoogleAuthProvider()
          await reauthenticateWithPopup(auth.currentUser, provider)
          await deleteUser(auth.currentUser)
        } catch (reauthErr) {
          if (reauthErr.code === 'auth/popup-blocked' || reauthErr.code === 'auth/popup-closed-by-user' || reauthErr.code === 'auth/cancelled-popup-request') {
            showToast(t('profile.loginAgainHint'), 'error')
            setDeleting(false)
            setShowDeleteConfirm(false)
            return
          }
          throw reauthErr
        }
      }
      navigate('/')
    } catch (err) {
      console.error('Delete account error:', err)
      showToast(t('profile.deleteError'), 'error')
    }
    setDeleting(false)
    setShowDeleteConfirm(false)
  }

  if (loading) return <Loading />

  if (!profileUid) {
    return <LoginGate title={t('profile.loginRequired')}>{t('profile.loginToSeeProfile')}</LoginGate>
  }

  const displayName = profile?.displayName || t('common.user')
  const photoURL = profile?.photoURL || ''
  const isMine = Boolean(isOwnProfile)
  const allCuisines = [...Object.values(CUISINE_VALUES).slice(1), ...form.cuisines.filter((c) => !CUISINE_KEY_BY_VALUE[c])]
  const cuisineName = (c) => (CUISINE_KEY_BY_VALUE[c] ? t(`discover.cuisines.${CUISINE_KEY_BY_VALUE[c]}`) : c)
  const toggleCuisine = (c) => setForm((prev) => ({ ...prev, cuisines: prev.cuisines.includes(c) ? prev.cuisines.filter((x) => x !== c) : [...prev.cuisines, c] }))

  // The left page shows what this person likes to cook or eat.
  const upcomingFirst = [...hostedDinners].sort((x, y) => (parseDinnerDate(y)?.getTime() || 0) - (parseDinnerDate(x)?.getTime() || 0))
  const liked = (profile?.cuisinePreferences || []).find((c) => CUISINE_KEY_BY_VALUE[c])
  const dish = liked ? CUISINE_KEY_BY_VALUE[liked] : upcomingFirst.length > 0 ? dishOf(upcomingFirst[0]) : 'table'
  const locale = i18n.language === 'en' ? 'en-US' : 'de-DE'
  const set = (key) => (e) => { const { value } = e.target; setForm((prev) => ({ ...prev, [key]: value })) }

  return (
    <div className="spread spread-profile">
      <div className="spread-left"><DishStage dishes={[]} active={dish} /></div>
      <div className="spread-right">
        <button className="detail-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={18} aria-hidden="true" /> {t('common.back')}
        </button>

        <header className="person">
          <div className="person-photo">
            {photoURL ? <img src={photoURL} alt="" /> : <span aria-hidden="true">{displayName[0]}</span>}
          </div>
          <div className="person-name">
            <h1>{displayName}</h1>
            {profile?.city && <p>{profile.city}</p>}
          </div>
        </header>

        {isOwnProfile && (
          <div className="person-tools">
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
            {!editing && !detailsMissing && <button className="btn btn-primary" onClick={() => setEditing(true)}>{t('profile.edit')}</button>}
            <button className="btn btn-outline" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
              {uploading ? t('common.saving') : t('profile.changePhoto')}
            </button>
            {photoURL && <button className="text-link" onClick={handleDeletePhoto} disabled={uploading}>{t('profile.removePhoto')}</button>}
          </div>
        )}

        {editing ? (
          <form className="person-form" onSubmit={handleSave}>
            <div className="form-group">
              <label className="form-label" htmlFor="p-bio">{t('profile.about')}</label>
              <textarea id="p-bio" className="form-textarea" placeholder={t('profile.aboutPlaceholder')} value={form.bio} onChange={set('bio')} rows={3} maxLength={1000} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="p-city">{t('profile.city')} <span className="required">*</span></label>
              <input id="p-city" className="form-input" type="text" placeholder={t('profile.cityPlaceholder')} value={form.city} onChange={set('city')} maxLength={100} required />
            </div>
            <fieldset className="form-group">
              <legend className="form-label">{t('profile.cuisinePrefs')}</legend>
              <div className="picks">
                {allCuisines.map((c) => (
                  <label key={c} className="pick">
                    <input type="checkbox" checked={form.cuisines.includes(c)} onChange={() => toggleCuisine(c)} />
                    <span>{cuisineName(c)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="form-group">
              <label className="form-label" htmlFor="p-insta">{t('profile.instagram')}</label>
              <div className="instagram-input-wrapper">
                <span className="instagram-input-prefix">@</span>
                <input id="p-insta" className="form-input instagram-input" placeholder={t('profile.instagramPlaceholder')} value={form.instagram} maxLength={30}
                  onChange={(e) => { const val = e.target.value.replace(/[^a-zA-Z0-9._]/g, ''); setForm(prev => ({ ...prev, instagram: val })) }} />
              </div>
            </div>

            <section className="only-you" aria-labelledby="p-private">
              <h2 id="p-private">{t('profile.onlyYou')}</h2>
              <p>{t('profile.onlyYouText')}</p>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="p-plz">{t('profile.postalCode')}</label>
                  <input id="p-plz" className="form-input" type="text" inputMode="numeric" autoComplete="postal-code" placeholder={t('profile.postalCodePlaceholder')} value={form.postalCode} onChange={set('postalCode')} maxLength={10} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="p-country">{t('profile.country')}</label>
                  <select id="p-country" className="form-select" value={form.country} onChange={set('country')}>
                    {COUNTRY_CODES.map(code => (<option key={code} value={code}>{t(`countries.${code}`)}</option>))}
                  </select>
                </div>
              </div>
              <small className="form-hint">{t('profile.postalCodeHint')}</small>
              <div className="form-group">
                <label className="form-label" htmlFor="p-allergies">{t('profile.allergies')}</label>
                <input id="p-allergies" className="form-input" placeholder={t('profile.allergiesPlaceholder')} value={form.allergies} onChange={set('allergies')} />
                <small className="form-hint">{t('profile.commaSeparated')}</small>
              </div>
              <label className="form-toggle-label">
                <input type="checkbox" className="tick" checked={form.shareAllergies} onChange={(e) => setForm((prev) => ({ ...prev, shareAllergies: e.target.checked }))} />
                <span className="toggle-text">{t('profile.shareAllergies')}</span>
              </label>
            </section>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary btn-large" disabled={saving}>{saving ? t('common.saving') : t('common.save')}</button>
              <button type="button" className="btn btn-outline btn-large" onClick={() => setEditing(false)}>{t('common.cancel')}</button>
            </div>
          </form>
        ) : (
          <>
            {profile?.bio && <p className="person-bio">{profile.bio}</p>}
            {!profile?.bio && !profile?.cuisinePreferences?.length && isMine && (
              <p className="person-bio person-bio-empty">{t('profile.empty')}</p>
            )}
            <dl className="zettel-facts">
              {profile?.cuisinePreferences?.length > 0 && (
                <div className="zettel-fact"><dt>{t('profile.likes')}</dt><dd>{profile.cuisinePreferences.map(cuisineName).join(', ')}</dd></div>
              )}
              {avgRating && (
                <div className="zettel-fact">
                  <dt>{t('dinner.rating')}</dt>
                  <dd>{t('dinner.ratingOf', { stars: Number(avgRating).toLocaleString(locale, { minimumFractionDigits: 1 }) })}, {t('dinner.ratingCount', { count: totalRatings })}</dd>
                </div>
              )}
              {profile?.instagram && (
                <div className="zettel-fact">
                  <dt>Instagram</dt>
                  <dd><a href={`https://instagram.com/${profile.instagram}`} target="_blank" rel="noopener noreferrer" className="zettel-host" data-guide="instagram">@{profile.instagram}</a></dd>
                </div>
              )}
            </dl>
            {detailsMissing && <LoadError>{t('profile.privateMissing')}</LoadError>}
            {isMine && details && (
              <section className="only-you" aria-labelledby="p-private">
                <h2 id="p-private">{t('profile.onlyYou')}</h2>
                <dl>
                  <div><dt>{t('profile.postalCode')}</dt><dd>{details.postalCode || t('profile.notGiven')}</dd></div>
                  <div><dt>{t('profile.allergies')}</dt><dd>{details.allergies?.length > 0 ? details.allergies.join(', ') : t('profile.notGiven')}</dd></div>
                </dl>
                {details.allergies?.length > 0 && <p>{details.shareAllergies ? t('profile.sharing') : t('profile.notSharing')}</p>}
              </section>
            )}
          </>
        )}

        {hostedDinners.length > 0 && !editing && (
          <section className="zettel-list" aria-labelledby="p-hosted">
            <h2 id="p-hosted" className="zettel-label">{isOwnProfile ? t('profile.dinnersMine') : t('profile.dinnersAt', { name: displayName })}</h2>
            <ul>
              {upcomingFirst.map(d => (
                <li key={d.id} className="cooked">
                  <Link to={`/dinner/${d.id}`}>
                    <span className="cooked-photo"><DishImage dish={dishOf(d)} alt="" sizes="110px" /></span>
                    <span><strong>{d.title}</strong>{[formatDinnerDate(d, i18n.language), d.location].filter(Boolean).join(', ')}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {isOwnProfile && !editing && (
          <section className="person-leave">
            {!showDeleteConfirm ? (
              <button className="my-row-delete" onClick={() => setShowDeleteConfirm(true)}>{t('profile.deleteAccount')}</button>
            ) : (
              <>
                <p>{t('profile.deleteConfirm')}</p>
                <div className="form-actions">
                  <button className="btn btn-danger" onClick={handleDeleteAccount} disabled={deleting}>{deleting ? t('profile.deleting') : t('profile.deleteFinal')}</button>
                  <button className="btn btn-outline" onClick={() => setShowDeleteConfirm(false)}>{t('common.cancel')}</button>
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
