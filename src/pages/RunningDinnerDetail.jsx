import { useState, useEffect } from 'react'
import { doc, getDoc, collection, addDoc, setDoc, deleteDoc, writeBatch, onSnapshot, serverTimestamp, query, orderBy } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import LoginModal from '../components/LoginModal'
import { COUNTRY_CODES, ADDRESS_PLACEHOLDERS } from '../utils/countries'
import { Loading } from '../components/PageStatus'

const DEMO = import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')

export default function RunningDinnerDetail() {
  const { t, i18n } = useTranslation()
  const { id } = useParams()
  const { user } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const courseLabel = (key) => {
    const map = { appetizer: 'runningDinner.appetizer', main: 'runningDinner.main', dessert: 'runningDinner.dessert', any: 'runningDinner.any' }
    return t(map[key] || 'runningDinner.any')
  }

  const [event, setEvent] = useState(null)
  const [teams, setTeams] = useState([])
  const [loading, setLoading] = useState(true)
  const [showLogin, setShowLogin] = useState(false)
  const [showRegister, setShowRegister] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [userTeam, setUserTeam] = useState(null)
  const [assigning, setAssigning] = useState(false)

  const [form, setForm] = useState({
    partnerName: '',
    partnerEmail: '',
    country: 'DE',
    address: '',
    preferredCourse: 'any'
  })

  // Load event in real-time
  useEffect(() => {
    if (!id) return
    // Dev only: /running-dinner/rd-1?demo[&as=team|organizer]. Stripped from production builds.
    if (DEMO) {
      import('../dev/demoDinners').then((m) => {
        const d = m.demoEvent(id, new URLSearchParams(window.location.search).get('as'))
        setEvent(d.event); setTeams(d.teams); setUserTeam(d.userTeam); setLoading(false)
      })
      return
    }
    const unsubscribe = onSnapshot(doc(db, 'runningDinners', id), (snap) => {
      if (snap.exists()) {
        setEvent({ id: snap.id, ...snap.data() })
      }
      setLoading(false)
    }, () => setLoading(false))
    return unsubscribe
  }, [id])

  // Load teams in real-time
  useEffect(() => {
    if (!id || DEMO) return
    const q = query(collection(db, 'runningDinners', id, 'teams'), orderBy('createdAt', 'asc'))
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }))
      setTeams(data)

      // Check if current user is already in a team
      if (user) {
        const found = data.find(t => t.member1Id === user.uid || t.member2Id === user.uid)
        setUserTeam(found || null)
      }
    })
    return unsubscribe
  }, [id, user])

  // One's own route, once the organizer has assigned the teams
  const [myRoute, setMyRoute] = useState(null)
  useEffect(() => {
    if (DEMO || !id || !userTeam?.assignedCourse) return undefined
    return onSnapshot(doc(db, 'runningDinners', id, 'teams', userTeam.id, 'private', 'route'), (snap) => setMyRoute(snap.exists() ? snap.data().route : null), () => {})
  }, [id, userTeam?.id, userTeam?.assignedCourse])

  const formatDate = (dateStr) => {
    if (!dateStr) return ''
    const locale = i18n.language === 'en' ? 'en-US' : 'de-DE'
    return new Date(dateStr).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  }

  const isOpen = () => {
    if (!event) return false
    if (event.status !== 'registration') return false
    if (!event.registrationDeadline) return true
    return new Date(event.registrationDeadline) >= new Date()
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  // Older teams kept their address in the team itself
  const getTeamAddress = (team) => {
    if (team.address && !team.plz && !team.city) return team.address
    const parts = []
    if (team.address) parts.push(team.address)
    const line2 = [team.plz, team.city].filter(Boolean).join(' ')
    if (line2) parts.push(line2)
    return parts.join('\n')
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    if (!user) { setShowLogin(true); return }
    if (DEMO) return

    if (!form.address.trim()) {
      showToast(t('runningDinner.addressRequired'), 'error')
      return
    }

    setSubmitting(true)
    try {
      const teamRef = await addDoc(collection(db, 'runningDinners', id, 'teams'), {
        member1Id: user.uid,
        member1Name: user.displayName || t('common.anonymous'),
        member2Id: '',
        member2Name: form.partnerName.trim() || '',
        preferredCourse: form.preferredCourse,
        assignedCourse: '',
        createdAt: serverTimestamp()
      })
      // Where the team lives is only for the organizer, and later for its own guests.
      try {
        await setDoc(doc(teamRef, 'private', 'contact'), { address: form.address.trim(), country: form.country, partnerEmail: form.partnerEmail.trim() })
      } catch (err) {
        await deleteDoc(teamRef).catch(() => {})
        throw err
      }
      showToast(t('runningDinner.registeredSuccess'), 'success')
      setShowRegister(false)
      setForm({ partnerName: '', partnerEmail: '', country: 'DE', address: '', preferredCourse: 'any' })
    } catch (err) {
      console.error('Register error:', err)
      showToast(t('runningDinner.registerError'), 'error')
    }
    setSubmitting(false)
  }

  const isOrganizer = user && event && event.organizerId === user.uid
  const deadlinePassed = event && event.registrationDeadline && new Date(event.registrationDeadline) < new Date()
  const canAssign = isOrganizer && deadlinePassed && event.status === 'registration' && teams.length >= 3

  const addMinutes = (timeStr, minutes) => {
    const [h, m] = timeStr.split(':').map(Number)
    const total = h * 60 + m + minutes
    const rh = Math.floor(total / 60) % 24
    const rm = total % 60
    return `${String(rh).padStart(2, '0')}:${String(rm).padStart(2, '0')}`
  }

  const handleAssignTeams = async () => {
    if (!canAssign || DEMO) return
    setAssigning(true)

    try {
      const contacts = Object.fromEntries(await Promise.all(teams.map(async (team) => {
        const snap = await getDoc(doc(db, 'runningDinners', id, 'teams', team.id, 'private', 'contact'))
        return [team.id, snap.exists() ? snap.data().address : getTeamAddress(team)]
      })))
      const courses = ['appetizer', 'main', 'dessert']
      const duration = event.courseDuration || 90
      const startTime = event.eventTime || '18:00'

      const teamsCopy = [...teams]
      const assigned = { appetizer: [], main: [], dessert: [] }
      const targetSize = Math.floor(teamsCopy.length / 3)

      for (const course of courses) {
        const preferred = teamsCopy.filter(t =>
          t.preferredCourse === course && !Object.values(assigned).flat().includes(t)
        )
        for (const team of preferred) {
          if (assigned[course].length < targetSize) {
            assigned[course].push(team)
          }
        }
      }

      const alreadyAssigned = new Set(Object.values(assigned).flat().map(t => t.id))
      const remaining = teamsCopy.filter(t => !alreadyAssigned.has(t.id))

      for (const course of courses) {
        while (assigned[course].length < targetSize && remaining.length > 0) {
          assigned[course].push(remaining.shift())
        }
      }
      while (remaining.length > 0) {
        const minCourse = courses.reduce((a, b) => assigned[a].length <= assigned[b].length ? a : b)
        assigned[minCourse].push(remaining.shift())
      }

      const courseMap = {}
      for (const course of courses) {
        for (const team of assigned[course]) {
          courseMap[team.id] = course
        }
      }

      const maxGroupCount = Math.max(...courses.map(c => assigned[c].length))
      const groups = []
      for (let i = 0; i < maxGroupCount; i++) {
        const group = {}
        for (const course of courses) {
          group[course] = assigned[course][i % assigned[course].length]
        }
        groups.push(group)
      }

      const batch = writeBatch(db)

      for (const team of teamsCopy) {
        const assignedCourse = courseMap[team.id]
        const myGroup = groups.find(g => Object.values(g).some(t => t.id === team.id))
        if (!myGroup) continue

        const route = courses.map((course, idx) => {
          const hostTeam = myGroup[course]
          const time = addMinutes(startTime, idx * duration)
          return {
            courseNumber: idx + 1,
            courseKey: course,
            hostTeamId: hostTeam.id,
            hostAddress: contacts[hostTeam.id],
            time
          }
        })

        const teamRef = doc(db, 'runningDinners', id, 'teams', team.id)
        batch.update(teamRef, { assignedCourse })
        batch.set(doc(teamRef, 'private', 'route'), { route })
      }

      batch.update(doc(db, 'runningDinners', id), { status: 'assigned' })

      await batch.commit()
      showToast(t('runningDinner.assignedSuccess', { count: teamsCopy.length }), 'success')
    } catch (err) {
      console.error('Assignment error:', err)
      showToast(t('runningDinner.assignError'), 'error')
    }
    setAssigning(false)
  }

  if (loading) return <Loading />

  if (!event) {
    return (
      <div className="empty-state">
        <h3>{t('runningDinner.eventNotFound')}</h3>
        <button className="btn btn-primary" onClick={() => navigate('/running-dinner')}>{t('runningDinner.toList')}</button>
      </div>
    )
  }

  const open = isOpen()
  const courses = ['appetizer', 'main', 'dessert']
  const start = event.eventTime || '18:00'
  const duration = event.courseDuration || 90
  const ownRoute = myRoute || userTeam?.route
  const route = ownRoute?.length > 0 ? ownRoute : null

  return (
    <div className="spread spread-detail">
      <div className="spread-left">
        <div className="stage">
          <img className="gate-photo" src="/images/film/door-1000.webp" srcSet="/images/film/door-1000.webp 1000w, /images/film/door-2000.webp 2000w" sizes="(max-width: 900px) 100vw, max(50vw, 150vh)" alt={t('runningDinner.photoAlt')} style={{ objectPosition: '58% 40%' }} />
          <p className="stage-caption"><small>{t('home.photoNote')}</small></p>
        </div>
      </div>
      <div className="spread-right zettel">
        <button className="detail-back" onClick={() => navigate('/running-dinner')}>
          <ArrowLeft size={18} aria-hidden="true" /> {t('common.back')}
        </button>

        <header className="zettel-head">
          <p className="zettel-when">
            <span className="zettel-date">{[formatDate(event.date), event.city].filter(Boolean).join(', ')}</span>
          </p>
          <h1>{event.title}</h1>
          {event.description && <p className="rd-lead">{event.description}</p>}
        </header>

        {userTeam ? (
          <section className="rd-you" aria-label={t('runningDinner.youAreRegistered')}>
            <strong>{t('runningDinner.youAreRegistered')}</strong>
            <span>{[userTeam.member1Name, userTeam.member2Name].filter(Boolean).join(' & ')}</span>
          </section>
        ) : open ? (
          !showRegister ? (
            <div className="rd-join">
              <button className="btn btn-primary zettel-cta" data-guide="team" onClick={() => user ? setShowRegister(true) : setShowLogin(true)}>
                {t('runningDinner.registerAsTeam')}
              </button>
              {event.registrationDeadline && <p className="zettel-hint">{t('runningDinner.until', { date: formatDate(event.registrationDeadline) })}</p>}
            </div>
          ) : (
          <form className="rd-register-form" onSubmit={handleRegister}>
            <h2 className="zettel-label">{t('runningDinner.teamRegistration')}</h2>

            <div className="form-group">
              <label className="form-label" htmlFor="rd-partnerName">{t('runningDinner.partnerName')}</label>
              <input className="form-input" id="rd-partnerName" name="partnerName" value={form.partnerName} onChange={handleChange} placeholder={t('runningDinner.partnerNamePlaceholder')} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="rd-partnerEmail">{t('runningDinner.partnerEmail')}</label>
              <input className="form-input" type="email" id="rd-partnerEmail" name="partnerEmail" value={form.partnerEmail} onChange={handleChange} placeholder={t('runningDinner.partnerEmailPlaceholder')} />
            </div>

            <div className="rd-form-divider">{t('runningDinner.yourAddress')}</div>

            <div className="form-group">
              <label className="form-label" htmlFor="rd-country">{t('runningDinner.country')}</label>
              <select className="form-select" id="rd-country" name="country" value={form.country} onChange={handleChange}>
                {COUNTRY_CODES.map(code => (
                  <option key={code} value={code}>{t(`countries.${code}`)}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="rd-address">{t('runningDinner.address')} *</label>
              <textarea
                className="form-textarea address-textarea"
                id="rd-address" name="address"
                value={form.address}
                onChange={handleChange}
                placeholder={ADDRESS_PLACEHOLDERS[form.country] || ADDRESS_PLACEHOLDERS.OTHER}
                rows={3}
                required
              />
              <small className="form-hint">{t('runningDinner.addressHint')}</small>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="rd-preferredCourse">{t('runningDinner.preferredCourse')}</label>
              <select className="form-input" id="rd-preferredCourse" name="preferredCourse" value={form.preferredCourse} onChange={handleChange}>
                <option value="any">{t('runningDinner.any')}</option>
                <option value="appetizer">{t('runningDinner.appetizer')}</option>
                <option value="main">{t('runningDinner.main')}</option>
                <option value="dessert">{t('runningDinner.dessert')}</option>
              </select>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? t('runningDinner.registering') : t('runningDinner.registerTeam')}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setShowRegister(false)}>{t('common.cancel')}</button>
            </div>
          </form>
          )
        ) : (
          <p className="rd-state">{event.status === 'assigned' ? t('runningDinner.teamsAssigned') : new Date(event.date) < new Date() ? t('runningDinner.over') : t('runningDinner.closedLong')}</p>
        )}

        {/* The evening as three lines; once teams are assigned, your own route. */}
        <section className="rd-evening" aria-labelledby="rd-evening-h">
          <h2 id="rd-evening-h">{route ? t('runningDinner.yourRoute') : t('runningDinner.flow')}</h2>
          <ol>
            {(route || courses.map((courseKey, i) => ({ courseKey, time: addMinutes(start, i * duration) }))).map((stop, i) => {
              const cooking = route && stop.hostTeamId === userTeam.id
              return (
                <li key={i} className={cooking ? 'is-yours' : ''}>
                  <span className="rd-stop-time">{stop.time}</span>
                  <span>
                    <strong>{courseLabel(stop.courseKey) || stop.courseName}</strong>
                    {route
                      ? <span className="display-address">{cooking ? t('runningDinner.youCook') : stop.hostAddress}</span>
                      : <span>{t(`runningDinner.flow_${stop.courseKey}`)}</span>}
                  </span>
                </li>
              )
            })}
          </ol>
          {!route && <p className="zettel-hint">{t('runningDinner.flowNote', { minutes: duration })}</p>}
        </section>

        {/* Organizer: assign teams once registration has closed */}
        {isOrganizer && deadlinePassed && event.status === 'registration' && (
          <section className="rd-assign">
            <p>{t('runningDinner.assignPlain', { count: teams.length })}{teams.length < 3 && ` ${t('runningDinner.needMinTeams')}`}</p>
            <button className="btn btn-primary" onClick={handleAssignTeams} disabled={assigning || !canAssign}>
              {assigning ? t('runningDinner.assigning') : t('runningDinner.assign')}
            </button>
          </section>
        )}

        <section className="zettel-list" aria-labelledby="rd-teams-h">
          <h2 id="rd-teams-h" className="zettel-label">{t('runningDinner.teamsList')} ({teams.length})</h2>
          {teams.length === 0 ? <p className="zettel-hint">{t('runningDinner.noTeams')}</p> : (
            <ul>
              {/* Names and course only: a team's address is its home. */}
              {teams.map(team => (
                <li key={team.id} className="zettel-row">
                  <span className="rd-team">{[team.member1Name, team.member2Name].filter(Boolean).join(' & ')}</span>
                  {team.assignedCourse && <span>{courseLabel(team.assignedCourse)}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
        {event.organizerName && <p className="zettel-hint rd-by">{t('runningDinner.organizedBy')} {event.organizerName}</p>}
      </div>

      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}
    </div>
  )
}
