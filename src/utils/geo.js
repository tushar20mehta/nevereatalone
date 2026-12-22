// Distances from postcodes. A postcode is looked up once (OpenStreetMap) and kept as a
// point rounded to about a kilometre; that is all that is ever compared or stored publicly.

const CACHE = 'postcodes'

function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE)) || {} } catch { return {} }
}

/** [lat, lon] for a postcode, or null when it is unknown. */
export async function locatePostcode(postalCode, country = 'DE') {
  const code = String(postalCode || '').trim()
  if (!/^[A-Za-z0-9 -]{3,10}$/.test(code)) return null
  const key = `${country}:${code}`
  const cache = readCache()
  if (cache[key]) return cache[key]
  try {
    const params = new URLSearchParams({ format: 'json', limit: '1', postalcode: code })
    if (/^[A-Za-z]{2}$/.test(country)) params.set('countrycodes', country.toLowerCase())
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`)
    const [hit] = await res.json()
    if (!hit) return null
    const point = [Number(hit.lat), Number(hit.lon)].map((n) => Math.round(n * 100) / 100)
    if (point.some((n) => !Number.isFinite(n))) return null
    try { localStorage.setItem(CACHE, JSON.stringify({ ...cache, [key]: point })) } catch { /* private mode */ }
    return point
  } catch {
    return null
  }
}

/** Where a restaurant is. Its address is public, so unlike a home it is not rounded. */
export async function locateRestaurant(street, postalCode, country = 'DE') {
  try {
    const params = new URLSearchParams({ format: 'json', limit: '1', street: street.trim(), postalcode: postalCode.trim() })
    if (/^[A-Za-z]{2}$/.test(country)) params.set('countrycodes', country.toLowerCase())
    const [hit] = await (await fetch(`https://nominatim.openstreetmap.org/search?${params}`)).json()
    const point = hit && [Number(hit.lat), Number(hit.lon)]
    if (isPoint(point)) return point
  } catch { /* the postcode has to do */ }
  return locatePostcode(postalCode, country)
}

export function isPoint(p) {
  return Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
}

/** Kilometres between two points as the crow flies, or null. */
export function distanceKm(a, b) {
  if (!isPoint(a) || !isPoint(b)) return null
  const rad = Math.PI / 180
  const h = Math.sin(((b[0] - a[0]) * rad) / 2) ** 2
    + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

/** "unter 2 km" / "ca. 7 km": never more exact than the postcodes behind it. */
export function distanceText(t, km) {
  if (km == null) return ''
  return km < 2 ? t('discover.veryClose') : t('discover.kmAway', { km: Math.round(km) })
}
