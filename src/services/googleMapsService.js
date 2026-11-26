const GOOGLE_SCRIPT_ID = 'nusatrip-google-maps-sdk'
let sdkPromise = null
let googleRoutesBlockedUntil = 0
let googleMapsAuthFailed = false
const authFailureListeners = new Set()

export function resetGoogleRoutesCooldown() {
  googleRoutesBlockedUntil = 0
}

export function onGoogleMapsAuthFailure(listener) {
  if (googleMapsAuthFailed) listener()
  authFailureListeners.add(listener)
  return () => authFailureListeners.delete(listener)
}

export function getGoogleMapsApiKey() {
  try {
    const raw = (import.meta.env?.VITE_GOOGLE_MAPS_API_KEY || '').trim()
    if (!raw || raw.includes('your-') || raw.includes('placeholder')) return ''
    return raw
  } catch {
    return ''
  }
}

export function isGoogleMapsConfigured() {
  return Boolean(getGoogleMapsApiKey())
}

export function stripHtmlToText(html) {
  if (typeof html !== 'string') return ''
  return html
    .replace(/<div[^>]*>/gi, ' · ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

export function loadGoogleMapsApi() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps hanya tersedia di peramban.'))
  }
  if (window.google?.maps?.Map) {
    return Promise.resolve(window.google.maps)
  }
  const apiKey = getGoogleMapsApiKey()
  if (!apiKey) {
    return Promise.reject(new Error('VITE_GOOGLE_MAPS_API_KEY belum dikonfigurasi.'))
  }
  if (sdkPromise) return sdkPromise

  sdkPromise = new Promise((resolve, reject) => {
    const prevAuthFailure = window.gm_authFailure
    let settled = false

    const finishError = (message) => {
      if (settled) return
      settled = true
      sdkPromise = null
      reject(new Error(message))
    }

    window.gm_authFailure = () => {
      googleMapsAuthFailed = true
      authFailureListeners.forEach((fn) => fn())
      if (typeof prevAuthFailure === 'function') prevAuthFailure()
      finishError('Autentikasi Google Maps API gagal. Periksa API key dan pembatasan domain.')
    }

    const existing = document.getElementById(GOOGLE_SCRIPT_ID)
    if (existing) {
      existing.addEventListener('load', () => {
        if (!settled && window.google?.maps) {
          settled = true
          resolve(window.google.maps)
        }
      })
      existing.addEventListener('error', () => finishError('Gagal memuat Google Maps SDK.'))
      return
    }

    const callbackName = '__nusatripGmapsInit'
    window[callbackName] = () => {
      delete window[callbackName]
      if (!settled && window.google?.maps) {
        settled = true
        resolve(window.google.maps)
      } else {
        finishError('Google Maps SDK tidak mengembalikan objek maps.')
      }
    }

    const script = document.createElement('script')
    script.id = GOOGLE_SCRIPT_ID
    script.async = true
    script.defer = true
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places,marker&language=id&region=ID&v=weekly&loading=async&callback=${callbackName}`
    script.onerror = () => finishError('Tidak dapat terhubung ke Google Maps API.')
    document.head.appendChild(script)

    window.setTimeout(() => {
      finishError('Waktu muat Google Maps API habis.')
    }, 15000)
  })

  return sdkPromise
}

const GEO_CACHE_KEY = 'nusatrip:geo-cache:v1'
const ROUTES_CACHE_KEY = 'nusatrip:gmaps-routes:v1'
const ROUTES_TTL_MS = 24 * 60 * 60 * 1000

function readLocalCache(storageKey, maxAgeMs = ROUTES_TTL_MS) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {}
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return {}
    const now = Date.now()
    const valid = {}
    for (const [k, entry] of Object.entries(parsed)) {
      if (entry && (!maxAgeMs || now - (entry.ts || 0) < maxAgeMs)) {
        valid[k] = entry
      }
    }
    return valid
  } catch {
    return {}
  }
}

function writeLocalCacheEntry(storageKey, entryKey, value, maxEntries = 40) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return
    const cache = readLocalCache(storageKey)
    cache[entryKey] = { ts: Date.now(), data: value }
    const entries = Object.entries(cache)
    if (entries.length > maxEntries) {
      entries.sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0))
    }
    window.localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(entries.slice(0, maxEntries))))
  } catch {
    // Abaikan kuota storage
  }
}

export async function geocodeCityWithGoogle(cityName) {
  const cleanName = String(cityName || '').trim()
  if (!cleanName) return null
  const cacheKey = cleanName.toLowerCase()
  const cached = readLocalCache(GEO_CACHE_KEY, 7 * 24 * 60 * 60 * 1000)[cacheKey]
  if (cached?.data) return cached.data

  if (isGoogleMapsConfigured()) {
    try {
      const maps = await loadGoogleMapsApi()
      const geocoder = new maps.Geocoder()
      const response = await geocoder.geocode({
        address: `${cleanName}, Indonesia`,
        componentRestrictions: { country: 'ID' },
      })
      const location = response?.results?.[0]?.geometry?.location
      if (location) {
        const coords = { lat: location.lat(), lng: location.lng(), name: cleanName }
        writeLocalCacheEntry(GEO_CACHE_KEY, cacheKey, coords)
        return coords
      }
    } catch {
      // Lanjut fallback Nominatim OpenStreetMap jika Google Geocoder dibatasi billing
    }
  }

  if (typeof fetch === 'undefined' || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return null
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3200)
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=id&limit=1&q=${encodeURIComponent(cleanName)}`
    const response = await fetch(url, { signal: controller.signal, headers: { 'Accept-Language': 'id' } })
    if (!response.ok) return null
    const results = await response.json()
    const first = Array.isArray(results) ? results[0] : null
    const lat = Number(first?.lat)
    const lng = Number(first?.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
    const coords = { lat, lng, name: cleanName }
    writeLocalCacheEntry(GEO_CACHE_KEY, cacheKey, coords)
    return coords
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function parseDurationSeconds(durationStr) {
  if (typeof durationStr === 'number') return Math.round(durationStr)
  const match = /^(\d+(?:\.\d+)?)s$/i.exec(String(durationStr || '').trim())
  return match ? Math.round(Number(match[1])) : 0
}

function formatCompactDistance(meters) {
  if (!Number.isFinite(meters) || meters <= 0) return ''
  if (meters < 1000) return `${Math.round(meters)} m`
  const km = meters / 1000
  return km < 10 ? `${km.toFixed(1).replace('.', ',')} km` : `${Math.round(km).toLocaleString('id-ID')} km`
}

function formatCompactDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return ''
  const mins = Math.max(1, Math.round(seconds / 60))
  const hours = Math.floor(mins / 60)
  const rem = mins % 60
  if (hours === 0) return `${rem} mnt`
  if (rem === 0) return `${hours} jam`
  return `${hours} jam ${rem} mnt`
}

export function decodeGooglePolyline(encoded) {
  if (!encoded || typeof encoded !== 'string') return []
  const points = []
  let index = 0
  let lat = 0
  let lng = 0
  while (index < encoded.length) {
    let shift = 0
    let result = 0
    let byte
    do {
      byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20 && index < encoded.length)
    lat += result & 1 ? ~(result >> 1) : result >> 1
    shift = 0
    result = 0
    do {
      byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20 && index < encoded.length)
    lng += result & 1 ? ~(result >> 1) : result >> 1
    points.push({ lat: lat / 1e5, lng: lng / 1e5 })
  }
  return points
}

export async function fetchGoogleDirectionsLeg(fromPoint, toPoint, travelMode = 'DRIVING') {
  if (!fromPoint || !toPoint || !isGoogleMapsConfigured() || typeof fetch === 'undefined') return null
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null

  const modeKey = ['DRIVING', 'WALKING', 'TRANSIT'].includes(travelMode) ? travelMode : 'DRIVING'
  const routeCacheKey = `${fromPoint.lat.toFixed(4)},${fromPoint.lng.toFixed(4)}->${toPoint.lat.toFixed(4)},${toPoint.lng.toFixed(4)}|${modeKey}`
  const cachedRoute = readLocalCache(ROUTES_CACHE_KEY)[routeCacheKey]
  if (cachedRoute?.data) return cachedRoute.data

  if (Date.now() < googleRoutesBlockedUntil) return null

  const apiKey = getGoogleMapsApiKey()
  const routesTravelMode = modeKey === 'WALKING' ? 'WALK' : modeKey === 'TRANSIT' ? 'TRANSIT' : 'DRIVE'

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3800)

  try {
    const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'routes.description,routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.legs.steps.navigationInstruction,routes.legs.steps.distanceMeters,routes.legs.steps.staticDuration,routes.legs.steps.startLocation',
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: fromPoint.lat, longitude: fromPoint.lng } } },
        destination: { location: { latLng: { latitude: toPoint.lat, longitude: toPoint.lng } } },
        travelMode: routesTravelMode,
        languageCode: 'id',
        regionCode: 'ID',
      }),
    })

    if (!response.ok) {
      if (response.status === 429 || response.status === 403) {
        googleRoutesBlockedUntil = Date.now() + 10 * 60 * 1000
      }
      return null
    }
    const data = await response.json()
    const route = data?.routes?.[0]
    const leg = route?.legs?.[0]
    if (!route || !leg) return null

    const path = decodeGooglePolyline(route.polyline?.encodedPolyline)
    const totalSeconds = parseDurationSeconds(route.duration)
    const steps = (leg.steps || []).map((step, index) => {
      const dist = Number(step.distanceMeters) || 0
      const secs = parseDurationSeconds(step.staticDuration)
      const nav = step.navigationInstruction || {}
      const startLatLng = step.startLocation?.latLng
      return {
        id: `gm-step-${index}`,
        instruction:
          stripHtmlToText(nav.instructions) ||
          `Lanjutkan perjalanan sejauh ${formatCompactDistance(dist) || 'beberapa meter'}`,
        roadName: '',
        distanceMeters: dist,
        distanceText: formatCompactDistance(dist),
        durationSeconds: secs,
        durationText: formatCompactDuration(secs),
        maneuver:
          nav.maneuver ||
          (modeKey === 'WALKING' ? 'walk' : modeKey === 'TRANSIT' ? 'transit' : 'straight'),
        location:
          startLatLng && Number.isFinite(startLatLng.latitude) && Number.isFinite(startLatLng.longitude)
            ? { lat: startLatLng.latitude, lng: startLatLng.longitude }
            : null,
      }
    })

    const computed = {
      source: 'google-maps',
      travelMode: modeKey,
      summary: route.description ? `Melalui ${route.description}` : 'Rute Google Maps',
      distanceMeters: Number(route.distanceMeters) || 0,
      durationSeconds: totalSeconds,
      path: path.length >= 2 ? path : [fromPoint, toPoint],
      steps,
    }
    writeLocalCacheEntry(ROUTES_CACHE_KEY, routeCacheKey, computed)
    return computed
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export function buildGoogleMapsDirectionsUrl({ origin, destination, waypoints = [], travelMode = 'driving' } = {}) {
  const url = new URL('https://www.google.com/maps/dir/')
  url.searchParams.set('api', '1')
  const formatPoint = (pt) => {
    if (!pt) return ''
    if (typeof pt === 'string') return pt
    if (Number.isFinite(pt.lat) && Number.isFinite(pt.lng)) return `${pt.lat},${pt.lng}`
    return pt.label || pt.name || ''
  }

  const o = formatPoint(origin)
  const d = formatPoint(destination)
  if (o) url.searchParams.set('origin', o)
  if (d) url.searchParams.set('destination', d)

  const middle = waypoints.map(formatPoint).filter(Boolean).slice(0, 8)
  if (middle.length > 0) url.searchParams.set('waypoints', middle.join('|'))

  const normalizedMode = String(travelMode || 'driving').toLowerCase()
  if (['driving', 'walking', 'transit', 'bicycling'].includes(normalizedMode)) {
    url.searchParams.set('travelmode', normalizedMode)
  }
  return url.toString()
}

export function buildGoogleMapsPlaceUrl(query, coords = null) {
  const url = new URL('https://www.google.com/maps/search/')
  url.searchParams.set('api', '1')
  if (query) {
    url.searchParams.set('query', query)
  } else if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
    url.searchParams.set('query', `${coords.lat},${coords.lng}`)
  }
  return url.toString()
}
