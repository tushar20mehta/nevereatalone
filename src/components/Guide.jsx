import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

// The logo as a companion. With a mouse it jumps out of the navigation, follows
// the pointer and says what the thing under it is for. On touch screens and with
// reduced motion it waits in the corner and explains what is in view when asked.
// Every sentence repeats what the page already says, so it is hidden from
// assistive technology while it follows the mouse.

// Something whose meaning depends on its state names its own topic: data-guide="…".

// First match wins, so the specific things come before the areas they sit in.
const TOPICS = [
  ['.film-play, .film-chapter', 'film'],
  ['.navbar-host', 'host'],
  ['.navbar-login', 'login'],
  ['.guide-btn, .logo-dropdown-guide', 'switch'],
  ['.language-btn', 'language'],
  ['.navbar-link[href="/"], .navbar-logo', 'discover'],
  ['.navbar-link[href^="/st"]', 'browse'],
  ['.navbar-link[href="/running-dinner"]', 'running'],
  ['.navbar-link[href="/my-dinners"]', 'mine'],
  ['.user-menu', 'profile'],
  ['.plates, .line-seats, .zettel-seats-body, .film-card-seats', 'plates'],
  ['.line-foot .btn', 'toDinner'],
  ['.line-out .line-host, .slip-out .slip-host, .zettel-out .zettel-host', 'hostNameOut'],
  ['.zettel-out .zettel-street, .zettel-out .zettel-place, .zettel-restaurant', 'addressOut'],
  ['.line-out', 'dinnerOut'],
  ['.wishes', 'wishes'],
  ['.wish', 'wish'],
  ['.lines-dishes .line', 'cookThis'],
  ['.line', 'dinner'],
  ['.tool-map', 'map'],
  ['.tool', 'search'],
  ['.zettel-host, .line-host, .slip-host', 'hostName'],
  ['.zettel-street, .zettel-place', 'address'],
  ['.chat-section', 'chat'],
  ['.guest-needs', 'needs'],
  ['.zettel-row', 'guests'],
  ['.stoebern-confirm', 'confirm'],
  ['.stoebern-actions .btn:nth-child(1)', 'next'],
  ['.stoebern-actions .btn:nth-child(2)', 'save'],
  ['.stoebern-card', 'card'],
  ['#host-title, #host-description', 'formWhat'],
  ['#host-date, #host-time', 'formWhen'],
  ['#host-location', 'formCity'],
  ['#host-address, #host-plz', 'formStreet'],
  ['.place-pick', 'formPlace'],
  ['#host-restaurant, #host-venue-street, #host-venue-plz', 'formVenue'],
  ['#host-cuisine', 'formCuisine'],
  ['.create-out #host-max-guests', 'formSeatsOut'],
  ['#host-max-guests', 'formSeats'],
  ['.form-toggle-label', 'formApprove'],
  ['.form-submit', 'formSubmit'],
  ['.my-row-pending', 'pending'],
  ['.my-dinners-tab', 'tabs'],
  ['.rd-evening', 'route'],
  ['.person', 'person'],
  ['.only-you', 'onlyYou'],
  ['.rd-row, .rd-join', 'runningRow'],
  ['.rd-hero', 'running'],
  ['.film', 'film'],
  ['.dinner-map', 'map'],
  ['.stage:has(.gate-photo)', 'people'],
  ['.stage', 'dish'],
  ['.evening', 'evening'],
  ['.invite', 'invite'],
  ['.create-page', 'host'],
]

function topicOf(target) {
  if (!target?.closest || target.closest('.modal-overlay, .cookie-banner')) return null
  const own = target.closest('[data-guide]')
  if (own) return { key: own.dataset.guide, el: own }
  for (const [selector, key] of TOPICS) {
    const el = target.closest(selector)
    if (el) return { key, el }
  }
  return null
}

const OFF_KEY = 'guideOff'

// The switch also sits in the navigation, so the state is shared through an event.
export function guideIsOff() {
  try { return localStorage.getItem(OFF_KEY) === '1' } catch { return false }
}
export function switchGuide(off) {
  try { localStorage.setItem(OFF_KEY, off ? '1' : '0') } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent('guide', { detail: off }))
}
export function useGuideOff() {
  const [off, setOff] = useState(guideIsOff)
  useEffect(() => {
    const on = (e) => setOff(e.detail)
    window.addEventListener('guide', on)
    return () => window.removeEventListener('guide', on)
  }, [])
  return off
}

function Mark({ open }) {
  // The crossed utensils of the logo; they part a little while the guide speaks.
  return (
    <svg className={`guide-mark${open ? ' is-open' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g className="guide-fork">
        <path d="m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8" />
        <path d="m2.1 21.8 6.4-6.3" />
        <path d="m19 5-7 7" />
      </g>
      <path className="guide-knife" d="M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7" />
    </svg>
  )
}

export default function Guide() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const off = useGuideOff()
  const [tucked, setTucked] = useState(false)
  const [follows] = useState(() => window.matchMedia('(hover: hover) and (pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [topic, setTopic] = useState(null)
  const [out, setOut] = useState(false)
  const [open, setOpen] = useState(false)
  const [flip, setFlip] = useState({ x: false, y: false })
  const bodyRef = useRef(null)

  // Following the pointer: a spring, so it hurries after you instead of sticking to you.
  useEffect(() => {
    if (off || !follows) return undefined
    const body = bodyRef.current
    if (!body) return undefined
    const home = () => {
      const logo = document.querySelector('.navbar-logo-icon')?.getBoundingClientRect()
      return logo ? { x: logo.left + logo.width / 2, y: logo.top + logo.height / 2 } : { x: 60, y: 36 }
    }
    const pos = home()
    const vel = { x: 0, y: 0 }
    let goal = home()
    let away = true
    let frame = 0
    let last = 0
    let target = null
    let resting = false // sent home with Escape; the logo wakes it again
    const place = () => { body.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)` }
    place()

    const step = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016)
      last = now
      const want = away ? home() : goal
      vel.x += ((want.x - pos.x) * 170 - vel.x * 19) * dt
      vel.y += ((want.y - pos.y) * 170 - vel.y * 19) * dt
      pos.x += vel.x * dt
      pos.y += vel.y * dt
      place()
      const still = Math.hypot(want.x - pos.x, want.y - pos.y) < 0.4 && Math.hypot(vel.x, vel.y) < 4
      if (still) { frame = 0; if (away) setOut(false); return }
      frame = requestAnimationFrame(step)
    }
    const run = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step) } }

    // Wait a moment before speaking, so crossing the page does not set off a chatter.
    let dwell = 0
    const look = (el) => {
      const found = topicOf(el)
      clearTimeout(dwell)
      dwell = setTimeout(() => setTopic(found ? found.key : null), found ? 160 : 60)
    }
    const onMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return
      if (resting) { if (!e.target.closest?.('.navbar-logo')) return; resting = false }
      const right = e.clientX > window.innerWidth - 330
      const low = e.clientY > window.innerHeight - 150
      goal = { x: e.clientX + (right ? -34 : 34), y: e.clientY + (low ? -34 : 34) }
      setFlip((f) => (f.x === right && f.y === low ? f : { x: right, y: low }))
      if (away) { away = false; setOut(true); vel.y = -900; vel.x = 260 }
      if (e.target !== target) { target = e.target; look(target) }
      run()
    }
    const leave = () => { away = true; target = null; clearTimeout(dwell); setTopic(null); run() }
    // Scrolling moves the page under a resting pointer.
    let scrollFrame = 0
    const onScroll = () => {
      if (away || scrollFrame) return
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0
        const el = document.elementFromPoint(goal.x - 34, goal.y - 34)
        if (el && el !== target) { target = el; look(el) }
      })
    }
    const onKey = (e) => { if (e.key === 'Escape') { resting = true; leave() } }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    document.documentElement.addEventListener('mouseleave', leave)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      document.documentElement.removeEventListener('mouseleave', leave)
      window.removeEventListener('keydown', onKey)
      clearTimeout(dwell)
      cancelAnimationFrame(frame)
      cancelAnimationFrame(scrollFrame)
    }
  }, [off, follows])

  // Waiting in the corner: explain whatever sits in the middle of the screen.
  useEffect(() => {
    if (off || follows || !open) return undefined
    let frame = 0
    const look = () => {
      frame = 0
      for (const y of [0.45, 0.3, 0.6]) {
        const found = topicOf(document.elementFromPoint(window.innerWidth / 2, window.innerHeight * y))
        if (found) { setTopic(found.key); return }
      }
      setTopic(null)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(look) }
    look()
    window.addEventListener('scroll', schedule, { passive: true })
    return () => { window.removeEventListener('scroll', schedule); cancelAnimationFrame(frame) }
  }, [off, follows, open, pathname])

  // In the corner it steps aside while you read on or type, and comes back when you scroll up.
  useEffect(() => {
    if (off || follows) return undefined
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (Math.abs(y - last) < 8) return
      setTucked(y > last && y > 80)
      last = y
    }
    const typing = (e) => { if (e.target.matches?.('input, textarea, select')) setTucked(e.type === 'focusin') }
    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('focusin', typing)
    document.addEventListener('focusout', typing)
    return () => {
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('focusin', typing)
      document.removeEventListener('focusout', typing)
    }
  }, [off, follows])

  useEffect(() => { setTopic(null); setTucked(false) }, [pathname])

  if (off) return null

  if (follows) {
    return (
      <div ref={bodyRef} className={`guide${out ? ' is-out' : ''}${topic ? ' is-talking' : ''}${flip.x ? ' to-left' : ''}${flip.y ? ' to-top' : ''}`} aria-hidden="true">
        <span className="guide-disc"><Mark open={Boolean(topic)} /></span>
        <span className="guide-says" key={topic || 'none'}>{topic && t(`guide.${topic}`)}</span>
      </div>
    )
  }

  return (
    <div className={`guide-corner${open ? ' is-open' : ''}${tucked && !open ? ' is-tucked' : ''}`}>
      {open && (
        <div className="guide-corner-says" role="status">
          <p>{t(topic ? `guide.${topic}` : 'guide.idle')}</p>
          <button type="button" onClick={() => { setOpen(false); switchGuide(true) }}>{t('guide.off')}</button>
        </div>
      )}
      <button type="button" className="guide-disc" aria-expanded={open} aria-label={open ? t('guide.close') : t('guide.ask')} onClick={() => setOpen(!open)}>
        <Mark open={open} />
      </button>
    </div>
  )
}
