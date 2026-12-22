import { useEffect, useRef } from 'react'

// Writes a 0→1 scroll-progress value as a CSS variable on `elementRef`.
// Progress is `window.scrollY / distance`, i.e. 0 at top of page, 1 after
// scrolling `distance` pixels. Good for a hero that sits at the top.
// Uses rAF, respects prefers-reduced-motion.
export function useScrollProgress(elementRef, { distance = 600, varName = '--scroll' } = {}) {
  const frameRef = useRef(0)

  useEffect(() => {
    const el = elementRef.current
    if (!el) return

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) {
      el.style.setProperty(varName, '1')
      return
    }

    const update = () => {
      const raw = window.scrollY / distance
      const clamped = Math.max(0, Math.min(1, raw))
      el.style.setProperty(varName, clamped.toFixed(4))
    }

    const onScroll = () => {
      if (frameRef.current) return
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = 0
        update()
      })
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frameRef.current) cancelAnimationFrame(frameRef.current)
    }
  }, [elementRef, distance, varName])
}

// Fires one-shot reveal: adds `is-visible` class when element first enters viewport.
export function useRevealOnScroll(ref, { threshold = 0.15 } = {}) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) {
      el.classList.add('is-visible')
      return
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          io.unobserve(entry.target)
        }
      })
    }, { threshold })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, threshold])
}

const clamp01 = (n) => Math.max(0, Math.min(1, n))

// Reports how far a tall section has been scrolled through, once per frame:
//   enter 0→1 while its top edge travels from the bottom of the viewport to `top`
//   run   0→1 while its sticky child is pinned
// Does nothing when the visitor prefers reduced motion.
export function useSectionScroll(ref, onProgress, { top = 0 } = {}) {
  const callback = useRef(onProgress)
  callback.current = onProgress

  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    let frame = 0
    const update = () => {
      frame = 0
      const rect = el.getBoundingClientRect()
      const view = window.innerHeight
      if (rect.bottom < -view || rect.top > view * 2) return
      callback.current({
        enter: clamp01((view - rect.top) / (view - top)),
        run: clamp01((top - rect.top) / Math.max(1, rect.height - (view - top))),
      })
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [ref, top])
}
