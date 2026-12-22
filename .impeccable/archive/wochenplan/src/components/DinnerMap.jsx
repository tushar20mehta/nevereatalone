import { useEffect, useRef, useState } from 'react'
import { MapPin } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { parseDinnerDate } from '../utils/dinner'

export default function DinnerMap({ dinners = [], onDinnerClick }) {
  const mapRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(null)
  const { i18n } = useTranslation()
  const locale = i18n.language === 'en' ? 'en-US' : 'de-DE'

  // Load Leaflet CSS + JS dynamically
  useEffect(() => {
    if (window.L) { setLoaded(true); return }

    const css = document.createElement('link')
    css.rel = 'stylesheet'
    css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
    document.head.appendChild(css)

    const script = document.createElement('script')
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    script.onload = () => setLoaded(true)
    script.onerror = () => setError('Leaflet konnte nicht geladen werden.')
    document.head.appendChild(script)

    return () => {
      document.head.removeChild(css)
      document.head.removeChild(script)
    }
  }, [])

  // Initialize map, locate dinners, draw marks
  useEffect(() => {
    if (!loaded || !mapRef.current) return
    const L = window.L
    let cancelled = false

    // Create map if not exists
    if (!mapInstanceRef.current) {
      mapInstanceRef.current = L.map(mapRef.current).setView([51.1657, 10.4515], 6)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19
      }).addTo(mapInstanceRef.current)
    }

    const map = mapInstanceRef.current
    const marks = L.layerGroup().addTo(map)
    const located = [] // { lat, lon, location, dinners }

    const isFull = (d) => Number(d.maxGuests) > 0 && (d.guests || []).length >= Number(d.maxGuests)
    const weekdayOf = (d) => {
      const when = parseDinnerDate(d)
      return when ? when.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '') : ''
    }

    // A slip listing several dinners. Built from text nodes: titles and places
    // are user-written and must never be parsed as HTML.
    const listOf = (heading, list) => {
      const popup = document.createElement('div')
      popup.className = 'map-popup'
      const head = document.createElement('strong')
      head.textContent = heading
      popup.appendChild(head)
      list.forEach((dinner) => {
        const line = document.createElement('button')
        line.type = 'button'
        line.textContent = [weekdayOf(dinner), dinner.time, dinner.title || 'Dinner'].filter(Boolean).join(' · ')
        if (onDinnerClick) line.addEventListener('click', () => onDinnerClick(dinner))
        popup.appendChild(line)
      })
      return popup
    }

    // Marks that would sit on top of each other at this zoom are drawn as one
    // box with their number in it; a single dinner is a box with its weekday.
    const draw = () => {
      marks.clearLayers()
      const groups = []
      located.forEach((place) => {
        const point = map.latLngToLayerPoint([place.lat, place.lon])
        const near = groups.find((g) => Math.abs(g.point.x - point.x) < 40 && Math.abs(g.point.y - point.y) < 40)
        if (near) near.places.push(place)
        else groups.push({ point, places: [place] })
      })
      groups.forEach((group) => {
        const here = group.places.flatMap((p) => p.dinners)
        const first = group.places[0]
        const single = here.length === 1
        const full = here.every(isFull)
        const icon = L.divIcon({
          className: `map-mark${full ? ' is-full' : ''}${single ? '' : ' is-group'}`,
          html: `<span>${single ? (full ? '' : weekdayOf(here[0])) : here.length}</span>`,
          iconSize: [36, 36],
          iconAnchor: [18, 18],
          popupAnchor: [0, -20],
        })
        const label = single ? (here[0].title || first.location) : `${here.length} · ${group.places.map((p) => p.location).join(', ')}`
        const marker = L.marker([first.lat, first.lon], { icon, title: label, alt: label }).addTo(marks)
        if (single) {
          if (onDinnerClick) marker.on('click', () => onDinnerClick(here[0]))
        } else if (group.places.length > 1 && map.getZoom() < map.getMaxZoom()) {
          // Different places that only look like one from up here: go closer.
          marker.on('click', () => map.fitBounds(group.places.map((p) => [p.lat, p.lon]), { padding: [60, 60], maxZoom: 15 }))
        } else {
          marker.bindPopup(listOf(first.location, here))
        }
      })
    }

    const frame = () => {
      if (located.length > 1) map.fitBounds(located.map((p) => [p.lat, p.lon]), { padding: [40, 40], maxZoom: 14 })
      else if (located.length === 1) map.setView([located[0].lat, located[0].lon], 13)
    }

    // Dinners at the same place share one mark (and one lookup).
    const places = new Map()
    dinners.forEach((dinner) => {
      const location = (dinner.location || dinner.address || '').trim()
      if (!location) return
      const key = location.toLowerCase()
      if (!places.has(key)) places.set(key, { location, dinners: [], geo: dinner.geo })
      places.get(key).dinners.push(dinner)
    })

    const add = (place, lat, lon) => {
      if (cancelled) return
      located.push({ lat, lon, location: place.location, dinners: place.dinners })
      frame()
      draw()
    }

    places.forEach(async (place) => {
      // A dinner may carry its own coordinates; otherwise the place name is looked up.
      if (Array.isArray(place.geo) && place.geo.length === 2) { add(place, place.geo[0], place.geo[1]); return }
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(place.location)}&limit=1`,
          { headers: { 'Accept-Language': 'de' } }
        )
        const data = await res.json()
        if (data && data.length > 0) add(place, parseFloat(data[0].lat), parseFloat(data[0].lon))
      } catch (err) {
        // Lookup failed for this place, skip
      }
    })

    map.on('zoomend', draw)
    return () => {
      cancelled = true
      map.off('zoomend', draw)
      map.removeLayer(marks)
    }
  }, [loaded, dinners, onDinnerClick, locale])

  // Cleanup map on unmount
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
    }
  }, [])

  if (error) {
    return (
      <div className="map-placeholder">
        <MapPin size={40} />
        <p>{error}</p>
      </div>
    )
  }

  if (!loaded) {
    return (
      <div className="map-placeholder">
        <p>Karte wird geladen...</p>
      </div>
    )
  }

  return (
    <>
      {/* Multiplies the grey map onto the paper colour (#f4d93d), as if photocopied onto the sheet. */}
      <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
        <filter id="map-on-paper" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="0.957 0 0 0 0  0 0.851 0 0 0  0 0 0.239 0 0  0 0 0 1 0" />
        </filter>
      </svg>
      <div ref={mapRef} className="dinner-map" />
    </>
  )
}
