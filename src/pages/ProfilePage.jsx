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
import { CUISINE_KEY_BY_VALUE, parseDinnerDate, formatDinnerDate } from '../utils/dinner'
import { COUNTRY_CODES } from '../utils/countries'
import { Loading } from '../components/PageStatus'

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
  const [form, setForm] = useState({
    bio: '',
    allergies: '',
    cuisinePreferences: '',
    country: 'DE',
    city: '',
    postalCode: '',
    street: '',
    instagram: ''
  })
  // Legacy multi-line address from older schema — shown read-only as a fallback
  // until the user fills out the new city/postalCode fields.
  const [legacyAddress, setLegacyAddress] = useState('')

  const profileUid = uid || user?.uid
  const isOwnProfile = user && profileUid === user.uid

  useEffect(() => {
    if (!profileUid) { setLoading(false); return }
    // Dev only: /profile?demo&as=me shows an example profile without touching the database.
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')) {
      import('../dev/demoDinners').then((m) => {
        setProfile(m.demoProfile)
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
          // Backwards compat: assemble a legacy string view if no new fields are set yet
          let legacy = ''
          if (!data.city && !data.postalCode) {
            legacy = data.address || ''
            if (!legacy && (data.street || data.plz || data.city)) {
              const parts = []
              if (data.street) parts.push(data.street)
              const line2 = [data.plz, data.city].filter(Boolean).join(' ')
              if (line2) parts.push(line2)
              legacy = parts.join('\n')
            }
            if (!legacy && data.location) legacy = data.location
          }
          setLegacyAddress(legacy)

          // Load private street address (only owner can read their own)
          let street = ''
          if (isOwnProfile && user && profileUid === user.uid) {
            try {
              const privSnap = await getDoc(doc(db, 'users', profileUid, 'private', 'address'))
              if (privSnap.exists()) street = privSnap.data().street || ''
            } catch (e) { /* no private doc yet */ }
          }

          setForm({
            bio: data.bio || '',
            allergies: (data.allergies || []).join(', '),
            cuisinePreferences: (data.cuisinePreferences || []).join(', '),
            country: data.country || 'DE',
            city: data.city || '',
            postalCode: data.postalCode || '',
            street,
            instagram: data.instagram || ''
          })
        } else if (isOwnProfile && user) {
          const initial = {
            displayName: user.displayName || '',
            email: user.email || '',
            photoURL: '',
            bio: '',
            allergies: [],
            cuisinePreferences: [],
            createdAt: new Date().toISOString()
          }
          await setDoc(doc(db, 'users', profileUid), initial)
          setProfile(initial)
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

  const handleSave = async () => {
    if (!user) return
    const city = form.city.trim()
    const postalCode = form.postalCode.trim()
    if (!city) { showToast(t('profile.cityRequired'), 'error'); return }
    if (!postalCode) { showToast(t('profile.postalCodeRequired'), 'error'); return }
    setSaving(true)
    try {
      const street = form.street.trim()
      const updates = {
        bio: form.bio.trim(),
        allergies: form.allergies.split(',').map(s => s.trim()).filter(Boolean),
        cuisinePreferences: form.cuisinePreferences.split(',').map(s => s.trim()).filter(Boolean),
        country: form.country,
        city,
        postalCode,
        instagram: form.instagram.trim().replace(/^@/, ''),
        displayName: user.displayName || '',
        email: user.email || '',
        photoURL: profile?.photoURL || ''
      }
      await setDoc(doc(db, 'users', user.uid), updates, { merge: true })

      // Write the sensitive street address into the private subcollection.
      // Set even if empty so that a cleared field removes the old value.
      await setDoc(doc(db, 'users', user.uid, 'private', 'address'), { street })

      setProfile(prev => ({ ...prev, ...updates }))
      setLegacyAddress('')
      setEditing(false)
      showToast(t('profile.profileSaved'), 'success')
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
        await deleteDoc(d.ref)
      }

      // 2. Remove user from guest arrays of all dinners they joined
      const guestSnap = await getDocs(query(collection(db, 'dinners'), where('guests', 'array-contains', uid)))
      for (const d of guestSnap.docs) {
        await updateDoc(d.ref, { guests: arrayRemove(uid) })
      }

      // 3. Delete running dinner teams where user is member
      const allEventsSnap = await getDocs(collection(db, 'runningDinners'))
      for (const event of allEventsSnap.docs) {
        const teamsSnap = await getDocs(collection(db, 'runningDinners', event.id, 'teams'))
        for (const team of teamsSnap.docs) {
          const data = team.data()
          if (data.member1Id === uid || data.member2Id === uid) {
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
          await deleteDoc(team.ref)
        }
        await deleteDoc(d.ref)
      }

      // 5. Delete user document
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
  // Public display: never shows street / house number. City + postal code only.
  // Fallback: if the user hasn't filled the new fields yet, show the legacy
  // string read-only so the profile isn't empty mid-migration.
  const publicLocationLine = [profile?.postalCode, profile?.city].filter(Boolean).join(' ')
  const hasNewAddress = !!(profile?.city || profile?.postalCode)
  const displayAddress = hasNewAddress ? publicLocationLine : legacyAddress
  const displayCountry = profile?.country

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
            <p>
              {[displayAddress && displayAddress.replace(/\n/g, ', '), displayAddress && displayCountry && t(`countries.${displayCountry}`, { defaultValue: displayCountry })].filter(Boolean).join(', ')}
            </p>
          </div>
        </header>

        {isOwnProfile && (
          <div className="person-tools">
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
            {!editing && <button className="btn btn-primary" onClick={() => setEditing(true)}>{t('profile.edit')}</button>}
            <button className="btn btn-outline" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
              {uploading ? t('common.saving') : t('profile.changePhoto')}
            </button>
            {photoURL && <button className="text-link" onClick={handleDeletePhoto} disabled={uploading}>{t('profile.removePhoto')}</button>}
          </div>
        )}

        {editing ? (
          <div className="person-form">
            <div className="form-group">
              <label className="form-label" htmlFor="p-bio">{t('profile.about')}</label>
              <textarea id="p-bio" className="form-textarea" placeholder={t('profile.aboutPlaceholder')} value={form.bio} onChange={set('bio')} rows={3} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="p-plz">{t('profile.postalCode')} <span className="required">*</span></label>
                <input id="p-plz" className="form-input" type="text" placeholder={t('profile.postalCodePlaceholder')} value={form.postalCode} onChange={set('postalCode')} required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="p-city">{t('profile.city')} <span className="required">*</span></label>
                <input id="p-city" className="form-input" type="text" placeholder={t('profile.cityPlaceholder')} value={form.city} onChange={set('city')} required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="p-country">{t('profile.country')}</label>
              <select id="p-country" className="form-select" value={form.country} onChange={set('country')}>
                {COUNTRY_CODES.map(code => (<option key={code} value={code}>{t(`countries.${code}`)}</option>))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="p-street">{t('profile.street')}</label>
              <input id="p-street" className="form-input" type="text" placeholder={t('profile.streetPlaceholder')} value={form.street} onChange={set('street')} />
              <small className="form-hint">{t('profile.addressPrivacyHint')}</small>
              {legacyAddress && !form.city && !form.postalCode && <small className="form-hint">{t('profile.legacyAddressNotice')}</small>}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="p-insta">{t('profile.instagram')}</label>
              <div className="instagram-input-wrapper">
                <span className="instagram-input-prefix">@</span>
                <input id="p-insta" className="form-input instagram-input" placeholder={t('profile.instagramPlaceholder')} value={form.instagram}
                  onChange={(e) => { const val = e.target.value.replace(/[^a-zA-Z0-9._]/g, ''); setForm(prev => ({ ...prev, instagram: val })) }} />
              </div>
              <small className="form-hint">{t('profile.instagramHint')}</small>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="p-allergies">{t('profile.allergies')}</label>
              <input id="p-allergies" className="form-input" placeholder={t('profile.allergiesPlaceholder')} value={form.allergies} onChange={set('allergies')} />
              <small className="form-hint">{t('profile.commaSeparated')}</small>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="p-cuisines">{t('profile.cuisinePrefs')}</label>
              <input id="p-cuisines" className="form-input" placeholder={t('profile.cuisinePrefsPlaceholder')} value={form.cuisinePreferences} onChange={set('cuisinePreferences')} />
              <small className="form-hint">{t('profile.commaSeparated')}</small>
            </div>
            <div className="form-actions">
              <button className="btn btn-primary btn-large" onClick={handleSave} disabled={saving}>{saving ? t('common.saving') : t('common.save')}</button>
              <button className="btn btn-outline btn-large" onClick={() => setEditing(false)}>{t('common.cancel')}</button>
            </div>
          </div>
        ) : (
          <>
            {profile?.bio && <p className="person-bio">{profile.bio}</p>}
            {!profile?.bio && !profile?.allergies?.length && !profile?.cuisinePreferences?.length && isOwnProfile && (
              <p className="person-bio person-bio-empty">{t('profile.empty')}</p>
            )}
            <dl className="zettel-facts">
              {profile?.cuisinePreferences?.length > 0 && (
                <div className="zettel-fact"><dt>{t('profile.likes')}</dt><dd>{profile.cuisinePreferences.join(', ')}</dd></div>
              )}
              {profile?.allergies?.length > 0 && (
                <div className="zettel-fact"><dt>{t('profile.avoids')}</dt><dd>{profile.allergies.join(', ')}</dd></div>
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
              {profile?.email && isOwnProfile && (
                <div className="zettel-fact"><dt>{t('profile.email')}</dt><dd>{profile.email}</dd></div>
              )}
            </dl>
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
