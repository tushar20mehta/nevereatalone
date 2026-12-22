import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CUISINE_KEY_BY_VALUE } from '../utils/dinner'

export const DISH_KEYS = ['italian', 'indian', 'asian', 'german', 'mediterranean', 'mexican', 'vegetarian']

// Which photo stands for a dinner: its own if the host has one, otherwise the
// (AI-generated) picture for its cuisine, otherwise the laid table.
export function dishOf(dinner) {
  if (dinner?.imageUrl) return dinner.imageUrl
  const key = CUISINE_KEY_BY_VALUE[dinner?.cuisine]
  return DISH_KEYS.includes(key) ? key : 'table'
}

export function dishSources(dish) {
  if (DISH_KEYS.includes(dish)) {
    return { src: `/images/dishes/${dish}-800.webp`, srcSet: `/images/dishes/${dish}-800.webp 800w, /images/dishes/${dish}-1600.webp 1600w` }
  }
  if (dish === 'table') {
    return { src: '/images/table/table-1000.webp', srcSet: '/images/table/table-1000.webp 1000w, /images/table/table-2000.webp 2000w' }
  }
  return { src: dish }
}

export const isStock = (dish) => dish === 'table' || DISH_KEYS.includes(dish)

export function DishImage({ dish, sizes = '100vw', className = '', eager = false, alt }) {
  const { t } = useTranslation()
  return (
    <img
      {...dishSources(dish)}
      sizes={sizes}
      className={className}
      alt={alt ?? (isStock(dish) ? t(`home.dishes.${dish}`) : '')}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
    />
  )
}

// "Symbolbild" on a photo that stands for a real dinner without being its own picture.
export function PhotoNote({ dish }) {
  const { t } = useTranslation()
  return isStock(dish) ? <small className="photo-note">{t('home.photoNote')}</small> : null
}

// The left-hand page: one dish fills it, and the next one is laid over it
// whenever `active` changes. `dishes` lists everything it may have to show.
// `caption` names the photo; without one, only the "Symbolbild" note remains; null hides both.
export function DishStage({ dishes, active, caption, children }) {
  const { t } = useTranslation()
  const [previous, setPrevious] = useState(null)
  const last = useRef(active)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (last.current === active) return
    setPrevious(last.current)
    last.current = active
  }, [active])

  // Everything but the first photo waits until the page has settled.
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 900)
    return () => clearTimeout(id)
  }, [])

  const all = [...new Set([active, ...dishes])]
  return (
    <div className="stage">
      {children || (
        <>
          <div className="stage-photos">
            {all.map((dish) => (
              (ready || dish === active || dish === previous) && (
                <div key={dish} className={`stage-photo${dish === active ? ' is-active' : ''}${dish === previous && dish !== active ? ' is-previous' : ''}`} aria-hidden={dish !== active}>
                  <DishImage dish={dish} eager sizes="(max-width: 900px) max(100vw, 62vh), max(50vw, 125vh)" />
                </div>
              )
            ))}
          </div>
          {caption !== null && (caption || isStock(active)) && (
            <p className="stage-caption">
              {caption && <span>{caption}</span>}
              {isStock(active) && <small>{t('home.photoNote')}</small>}
            </p>
          )}
        </>
      )}
    </div>
  )
}
