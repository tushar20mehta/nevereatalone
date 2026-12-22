import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Pause, Play } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import Seats from './Seats'

// The explainer that opens the site: one evening in four chapters. The words and
// the little dinner card are part of the page (translated, readable, clickable);
// each chapter has a photograph and, once it exists, a silent clip on top of it.
// To add a clip: put it in public/video and name it here, e.g. clip: '/video/kapitel-1.mp4'.
const CHAPTERS = [
  { key: 'alone', image: 'alone', clip: null, focus: '62% 40%', focusNarrow: '64% 30%' },
  { key: 'seat', image: 'cooking-wide', clip: null, focus: '55% 60%', focusNarrow: '68% 20%' },
  { key: 'arrive', image: 'door', clip: null, focus: '62% 40%', focusNarrow: '55% 30%' },
  { key: 'together', image: 'people', clip: null, focus: '50% 40%', focusNarrow: '43% 40%' },
]
const CHAPTER_MS = 5600

// `ready`: the dinners are known, `blank`: there are none, so the way in is hosting.
export default function Film({ ready = true, blank = false }) {
  const { t } = useTranslation()
  const calm = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [chapter, setChapter] = useState(0)
  const [playing, setPlaying] = useState(!calm)
  const [visible, setVisible] = useState(true)
  const ref = useRef(null)
  const barsRef = useRef([])
  const elapsed = useRef(0)

  const go = useCallback((i) => { elapsed.current = 0; setChapter(i) }, [])

  // Nothing runs while the film is scrolled away or the tab is hidden.
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    barsRef.current.forEach((bar, i) => { if (bar) bar.style.transform = `scaleX(${i < chapter ? 1 : 0})` })
    if (!playing || !visible) {
      const bar = barsRef.current[chapter]
      if (bar) bar.style.transform = `scaleX(${playing ? elapsed.current / CHAPTER_MS : 1})`
      return undefined
    }
    let frame
    let last = performance.now()
    const tick = (now) => {
      elapsed.current += Math.min(now - last, 100)
      last = now
      const bar = barsRef.current[chapter]
      if (bar) bar.style.transform = `scaleX(${Math.min(1, elapsed.current / CHAPTER_MS)})`
      if (elapsed.current >= CHAPTER_MS) {
        // One evening, told once: it rests on the full table until someone plays it again.
        if (chapter === CHAPTERS.length - 1) setPlaying(false)
        else go(chapter + 1)
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [chapter, playing, visible, go])

  const joined = chapter >= 1
  const toggle = () => {
    if (!playing && chapter === CHAPTERS.length - 1) go(0)
    setPlaying(!playing)
  }
  return (
    <section className={`film${playing ? ' is-playing' : ''}`} ref={ref} aria-label={t('film.label')}>
      <h1 className="only-read">Never Eat Alone: {t('discover.heroTitle')} {t('discover.heroTitleItalic')}</h1>
      <ol className="only-read">
        {CHAPTERS.map((c) => <li key={c.key}>{t(`film.${c.key}.name`)}: {t(`film.${c.key}.title`)} {t(`film.${c.key}.text`)}</li>)}
      </ol>
      <div className="film-scenes" aria-hidden="true">
        {CHAPTERS.map((c, i) => (
          <div key={c.key} className={`film-scene${i === chapter ? ' is-on' : ''}`}>
            <img
              src={`/images/film/${c.image}-1000.webp`}
              srcSet={`/images/film/${c.image}-1000.webp 1000w, /images/film/${c.image}-2000.webp 2000w`}
              sizes="max(100vw, 178vh)"
              style={{ '--focus': c.focus, '--focus-narrow': c.focusNarrow }}
              alt=""
              loading={i === 0 ? 'eager' : 'lazy'}
              decoding="async"
            />
            {c.clip && !calm && (i === chapter || i === (chapter + 1) % CHAPTERS.length) && (
              <video src={c.clip} muted playsInline loop autoPlay={i === chapter} preload="auto" style={{ '--focus': c.focus, '--focus-narrow': c.focusNarrow }} />
            )}
          </div>
        ))}
      </div>

      <div className="film-body">
        <div className="film-words" aria-hidden="true">
          {CHAPTERS.map((c, i) => (
            <div key={c.key} className={`film-line${i === chapter ? ' is-on' : ''}`}>
              <p className="film-title">{t(`film.${c.key}.title`)}</p>
              <p>{t(`film.${c.key}.text`)}</p>
            </div>
          ))}
        </div>

        {/* The same dinner card through all four chapters: it is how the site works. */}
        <div className="film-card" aria-hidden="true">
          <img src="/images/dishes/italian-800.webp" alt="" />
          <div className="film-card-body">
            <strong>{t('film.card.title')}</strong>
            <span>{t('film.card.when')}</span>
            <span className="film-card-seats">
              <Seats max={5} taken={chapter === 3 ? 5 : joined ? 4 : 3} own={joined} ownAt={3} label="" />
            </span>
            <div className="film-card-foot">
              <span className={`film-card-step${chapter === 0 ? ' is-on' : ''}`}>{t('discover.seatsFree', { count: 2 })}</span>
              <span className={`film-card-step${chapter === 1 ? ' is-on' : ''}`}>{t('film.card.yours')}</span>
              <span className={`film-card-step${chapter === 2 ? ' is-on' : ''}`}>{t('film.card.address')}</span>
              <span className={`film-card-step${chapter === 3 ? ' is-on' : ''}`}>{t('film.card.enjoy')}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="film-bar">
        <div className={`film-actions${ready ? ' is-ready' : ''}`}>
          {blank ? (
            <>
              <Link to="/create" className="btn btn-large btn-light">{t('discover.hostDinner')}</Link>
              <Link to="/running-dinner" className="film-link">{t('navbar.runningDinner')}</Link>
            </>
          ) : (
            <>
              <a href="#dinners" className="btn btn-large btn-light">{t('home.seeDinners')}</a>
              <Link to="/create" className="film-link">{t('discover.hostDinner')}</Link>
            </>
          )}
        </div>
        <div className="film-controls">
          <button type="button" className="film-play" onClick={toggle} aria-label={playing ? t('film.pause') : t('film.play')}>
            {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
          </button>
          {CHAPTERS.map((c, i) => (
            <button key={c.key} type="button" className={`film-chapter${i === chapter ? ' is-on' : ''}`} aria-current={i === chapter ? 'step' : undefined} onClick={() => { setPlaying(false); go(i) }}>
              <span className="film-track"><span ref={(el) => { barsRef.current[i] = el }} /></span>
              <span className="film-chapter-name">{t(`film.${c.key}.name`)}</span>
            </button>
          ))}
        </div>
      </div>
      <small className="photo-note film-note">{t('home.photoNote')}</small>
    </section>
  )
}
