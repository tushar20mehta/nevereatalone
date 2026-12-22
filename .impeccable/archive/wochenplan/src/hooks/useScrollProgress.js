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
