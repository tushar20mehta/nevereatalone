import { useEffect, useState } from 'react'
import { collection, addDoc, doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../context/AuthContext'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import LoginModal from '../components/LoginModal'
import { DishStage, DISH_KEYS } from '../components/Dish'
import { CUISINE_VALUES } from '../utils/dinner'
import { locatePostcode, locateRestaurant } from '../utils/geo'
import { loadDetails } from '../utils/account'

const CUISINES = ['Italienisch','Asiatisch','Deutsch','Mexikanisch','Indisch','Mediterran','Vegetarisch']
const CUISINE_KEYS = { 'Italienisch': 'italian', 'Asiatisch': 'asian', 'Deutsch': 'german', 'Mexikanisch': 'mexican', 'Indisch': 'indian', 'Mediterran': 'mediterranean', 'Vegetarisch': 'vegetarian' }

function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function Hosten() {
  const { t } = useTranslation()
  const { user, profilePhoto } = useAuth()
  const navigate = useNavigate()
  const [showLogin, setShowLogin] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  // A plan line links here with its day (?date=YYYY-MM-DD); past or malformed dates are ignored.
  const [searchParams] = useSearchParams()
  const wantedDate = searchParams.get('date') || ''
  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(wantedDate) && wantedDate >= todayISO() ? wantedDate : ''
  // The homepage links here with a cuisine (?cuisine=italian).
  const wantedCuisine = searchParams.get('cuisine') || ''
  const startCuisine = DISH_KEYS.includes(wantedCuisine) ? CUISINE_VALUES[wantedCuisine] : ''
  const [form, setForm] = useState({
    title:'', description:'', date: startDate, time:'19:00',
    // The restaurant has its own fields, so a home address typed before never becomes public.
    kind: searchParams.get('place') === 'restaurant' ? 'restaurant' : 'home',
    restaurant:'', venueStreet:'', venuePostalCode:'',
    location:'', address:'', postalCode:'', cuisine: startCuisine, maxGuests:4,
    approvalRequired: false
  })

  // Most people cook at home: start with the postcode from the profile.
  const [country, setCountry] = useState('DE')
  useEffect(() => {
    if (!user) return
    loadDetails(user.uid).then((d) => {
      setCountry(d.country || 'DE')
      if (d.postalCode) setForm((prev) => (prev.postalCode ? prev : { ...prev, postalCode: d.postalCode }))
    }).catch(() => {})
  }, [user])

  const out = form.kind === 'restaurant'

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!user) { setShowLogin(true); return }
    setSubmitting(true)
    try {
      // The sensitive street/number is never stored in the public dinner
      // document. It's written to the /private/location subcollection below
      // and gated by Firestore rules (host + approved guests only).
      const { address, postalCode, kind, restaurant, venueStreet, venuePostalCode, ...publicFields } = form
      // Of a home, only a point rounded to about a kilometre is public, for distances and the map.
      const geo = out ? await locateRestaurant(venueStreet, venuePostalCode, country) : await locatePostcode(postalCode, country)
      const dinnerRef = await addDoc(collection(db, 'dinners'), {
        ...publicFields,
        kind,
        ...(out && { restaurant: restaurant.trim(), restaurantAddress: `${venueStreet.trim()}, ${venuePostalCode.trim()}` }),
        ...(geo && { geo }),
        maxGuests: Number(form.maxGuests),
        hostId: user.uid,
        hostName: user.displayName || t('common.anonymous'),
        hostPhoto: profilePhoto || '',
        guests: [],
        pendingGuests: [],
        createdAt: serverTimestamp()
      })

      // Without its address a dinner is no use to anyone, so it does not stay behind.
      if (!out) try {
        await setDoc(doc(db, 'dinners', dinnerRef.id, 'private', 'location'), { street: address.trim(), postalCode: postalCode.trim() })
      } catch (err) {
        await deleteDoc(dinnerRef).catch(() => {})
        throw err
      }

      navigate('/my-dinners')
    } catch (error) {
      console.error('Error:', error)
      alert(t('host.error'))
    } finally {
      setSubmitting(false)
    }
  }

  const dish = CUISINE_KEYS[form.cuisine] || 'table'

  return (
    <div className="spread spread-form">
      <div className="spread-left"><DishStage dishes={DISH_KEYS} active={dish} caption={t(`home.dishes.${dish}`)} /></div>
      <div className={`spread-right create-page${out ? ' create-out' : ''}`}>
      <h1>{t('host.title')}</h1>
      <p>{t(out ? 'host.subtitleOut' : 'host.subtitle')}</p>

      <form onSubmit={handleSubmit}>
        <fieldset className="form-group place-pick">
          <legend className="form-label">{t('host.place')}</legend>
          <div className="picks">
            {['home', 'restaurant'].map((kind) => (
              <label key={kind} className="pick">
                <input type="radio" name="kind" value={kind} checked={form.kind === kind} onChange={handleChange} />
                <span>{t(`host.places.${kind}`)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="form-group">
          <label className="form-label" htmlFor="host-title">{t('host.dinnerTitle')} <span className="required">*</span></label>
          <input className="form-input" type="text" id="host-title" name="title" placeholder={t(out ? 'host.dinnerTitlePlaceholderOut' : 'host.dinnerTitlePlaceholder')} value={form.title} onChange={handleChange} required/>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="host-description">{t('host.description')}</label>
          <textarea className="form-textarea" id="host-description" name="description" placeholder={t(out ? 'host.descriptionPlaceholderOut' : 'host.descriptionPlaceholder')} value={form.description} onChange={handleChange}/>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label" htmlFor="host-date">{t('host.date')} <span className="required">*</span></label>
            <input className="form-input" type="date" id="host-date" name="date" min={todayISO()} value={form.date} onChange={handleChange} required/>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="host-time">{t('host.time')} <span className="required">*</span></label>
            <input className="form-input" type="time" id="host-time" name="time" value={form.time} onChange={handleChange} required/>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="host-location">{t('host.locationCity')} <span className="required">*</span></label>
          <input className="form-input" type="text" id="host-location" name="location" placeholder={t('host.locationPlaceholder')} value={form.location} onChange={handleChange} maxLength={200} required/>
        </div>

        {out ? (
          <>
            <div className="form-group">
              <label className="form-label" htmlFor="host-restaurant">{t('host.restaurant')} <span className="required">*</span></label>
              <input className="form-input" type="text" id="host-restaurant" name="restaurant" autoComplete="off" placeholder={t('host.restaurantPlaceholder')} value={form.restaurant} onChange={handleChange} maxLength={120} pattern=".*\S.*" aria-describedby="host-venue-hint" required/>
            </div>
            <div className="form-row form-row-street">
              <div className="form-group">
                <label className="form-label" htmlFor="host-venue-street">{t('host.address')} <span className="required">*</span></label>
                <input className="form-input" type="text" id="host-venue-street" name="venueStreet" autoComplete="off" placeholder={t('host.venuePlaceholder')} value={form.venueStreet} onChange={handleChange} maxLength={200} pattern=".*\S.*" required/>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="host-venue-plz">{t('profile.postalCode')} <span className="required">*</span></label>
                <input className="form-input" type="text" id="host-venue-plz" name="venuePostalCode" inputMode="numeric" autoComplete="off" placeholder={t('profile.postalCodePlaceholder')} value={form.venuePostalCode} onChange={handleChange} minLength={3} maxLength={10} required/>
              </div>
            </div>
            <small className="form-hint venue-hint" id="host-venue-hint">{t('host.venueHint')}</small>
          </>
        ) : (
        <section className="only-you" aria-labelledby="host-private">
          <h2 id="host-private">{t('host.onlyGuests')}</h2>
          <p>{t('host.onlyGuestsText')}</p>
          <div className="form-row form-row-street">
            <div className="form-group">
              <label className="form-label" htmlFor="host-address">{t('host.address')} <span className="required">*</span></label>
              <input className="form-input" type="text" id="host-address" name="address" autoComplete="street-address" placeholder={t('host.addressPlaceholder')} value={form.address} onChange={handleChange} maxLength={200} required/>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="host-plz">{t('profile.postalCode')} <span className="required">*</span></label>
              <input className="form-input" type="text" id="host-plz" name="postalCode" inputMode="numeric" autoComplete="postal-code" placeholder={t('profile.postalCodePlaceholder')} value={form.postalCode} onChange={handleChange} minLength={3} maxLength={10} required/>
            </div>
          </div>
        </section>
        )}

        <div className="form-row">
          <div className="form-group">
            <label className="form-label" htmlFor="host-cuisine">{t('host.cuisine')} <span className="required">*</span></label>
            <select className="form-select" id="host-cuisine" name="cuisine" value={form.cuisine} onChange={handleChange} required>
              <option value="">{t('host.chooseCuisine')}</option>
              {CUISINES.map((c) => (<option key={c} value={c}>{t(`discover.cuisines.${CUISINE_KEYS[c]}`)}</option>))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="host-max-guests">{t(out ? 'host.maxGuestsOut' : 'host.maxGuests')} <span className="required">*</span></label>
            <input className="form-input" type="number" id="host-max-guests" name="maxGuests" min="1" max="20" value={form.maxGuests} onChange={handleChange} required/>
          </div>
        </div>

        <div className="form-group">
          <label className="form-toggle-label">
            <input
              type="checkbox"
              name="approvalRequired"
              checked={form.approvalRequired}
              onChange={handleChange}
              className="tick"
            />
            <span className="toggle-text">{t('host.approvalRequired')}</span>
          </label>
          <small className="form-hint">{t('host.approvalHint')}</small>
        </div>

        <button type="submit" className="btn btn-primary form-submit" disabled={submitting}>
          {submitting ? t('host.submitting') : t('host.submit')}
        </button>
      </form>
      {showLogin && <LoginModal onClose={() => setShowLogin(false)}/>}
      </div>
    </div>
  )
}
