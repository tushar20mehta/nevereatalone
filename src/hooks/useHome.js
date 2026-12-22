import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { loadDetails } from '../utils/account'
import { isPoint, locatePostcode } from '../utils/geo'

const KEY = 'homePostcode'

// Where "near me" starts: the postcode in the profile, or the one typed into the
// search. The typed one stays in this browser.
export function useHome() {
  const { user } = useAuth()
  const [postalCode, setPostalCode] = useState(() => { try { return localStorage.getItem(KEY) || '' } catch { return '' } })
  const [country, setCountry] = useState('DE')
  const [home, setHome] = useState(null)

  useEffect(() => {
    if (!user || (import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo'))) return undefined
    let cancelled = false
    loadDetails(user.uid).then((d) => {
      if (cancelled) return
      setCountry(d.country || 'DE')
      setPostalCode((typed) => typed || d.postalCode || '')
      if (isPoint(d.geo)) setHome((now) => now || d.geo)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [user])

  // Look a postcode up once the typing has paused.
  useEffect(() => {
    const code = postalCode.trim()
    if (code.length < 4) { setHome(null); return undefined }
    let cancelled = false
    const id = setTimeout(async () => {
      const point = await locatePostcode(code, country)
      if (!cancelled) setHome(point)
    }, 500)
    return () => { cancelled = true; clearTimeout(id) }
  }, [postalCode, country])

  const change = useCallback((value) => {
    setPostalCode(value)
    try { if (value.trim()) localStorage.setItem(KEY, value.trim()); else localStorage.removeItem(KEY) } catch { /* private mode */ }
  }, [])

  return { home, postalCode, setPostalCode: change }
}
