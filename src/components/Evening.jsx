import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useSectionScroll } from '../hooks/useScrollProgress'

const START = 19 * 60 + 30
const END = 22 * 60 + 50

// One evening at the table, told by scrolling: the photo opens to the full
// width, the clock runs, and the laid table gives way to the eaten one.
export default function Evening() {
  const { t } = useTranslation()
  const ref = useRef(null)
  const clockRef = useRef(null)

  useSectionScroll(ref, ({ enter, run }) => {
    const el = ref.current
    if (!el) return
    const turn = Math.max(0, Math.min(1, (run - 0.22) / 0.56))
    el.style.setProperty('--open', enter.toFixed(4))
    el.style.setProperty('--turn', turn.toFixed(4))
    el.classList.toggle('is-late', turn > 0.5)
    const minutes = Math.round((START + (END - START) * turn) / 5) * 5
    const text = `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
    if (clockRef.current && clockRef.current.textContent !== text) clockRef.current.textContent = text
  }, { top: 72 })

  return (
    <section className="evening" ref={ref} aria-label={t('home.eveningLabel')}>
      <div className="evening-stage">
        <figure className="evening-photo evening-full">
          <picture>
            <source media="(max-width: 900px) and (orientation: portrait)" srcSet="/images/table/table-portrait.webp" />
            <img src="/images/table/table-1000.webp" srcSet="/images/table/table-1000.webp 1000w, /images/table/table-2000.webp 2000w" sizes="max(100vw, 178vh)" alt={t('home.dishes.table')} loading="lazy" decoding="async" />
          </picture>
        </figure>
        <figure className="evening-photo evening-eaten">
          <picture>
            <source media="(max-width: 900px) and (orientation: portrait)" srcSet="/images/table/after-portrait.webp" />
            <img src="/images/table/after-1000.webp" srcSet="/images/table/after-1000.webp 1000w, /images/table/after-2000.webp 2000w" sizes="max(100vw, 178vh)" alt={t('home.eveningAfterAlt')} loading="lazy" decoding="async" />
          </picture>
        </figure>
        <div className="evening-note">
          <span className="evening-clock" ref={clockRef} aria-hidden="true">19:30</span>
          <p className="evening-lines">
            <span className="evening-early">{t('home.eveningEarly')}</span>
            <span className="evening-late">{t('home.eveningLate')}</span>
          </p>
        </div>
      </div>
    </section>
  )
}
