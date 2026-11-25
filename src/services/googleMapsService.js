const GOOGLE_SCRIPT_ID = 'nusatrip-google-maps-sdk'
let sdkPromise = null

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

export async function geocodeCityWithGoogle(cityName) {
  if (!cityName || !isGoogleMapsConfigured()) return null
  try {
    const maps = await loadGoogleMapsApi()
    const geocoder = new maps.Geocoder()
    const response = await geocoder.geocode({
      address: `${cityName}, Indonesia`,
      componentRestrictions: { country: 'ID' },
    })
    const location = response?.results?.[0]?.geometry?.location
    if (!location) return null
    return {
      lat: location.lat(),
      lng: location.lng(),
      name: cityName,
    }
  } catch {
    return null
  }
}

export async function fetchGoogleDirectionsLeg(fromPoint, toPoint, travelMode = 'DRIVING') {
  if (!fromPoint || !toPoint || !isGoogleMapsConfigured()) return null
  try {
    const maps = await loadGoogleMapsApi()
    const service = new maps.DirectionsService()
    const modeKey = ['DRIVING', 'WALKING', 'TRANSIT'].includes(travelMode) ? travelMode : 'DRIVING'

    const result = await service.route({
      origin: { lat: fromPoint.lat, lng: fromPoint.lng },
      destination: { lat: toPoint.lat, lng: toPoint.lng },
      travelMode: maps.TravelMode[modeKey],
      region: 'ID',
    })

    const route = result?.routes?.[0]
    const leg = route?.legs?.[0]
    if (!route || !leg) return null

    const path = (route.overview_path || []).map((pt) => ({ lat: pt.lat(), lng: pt.lng() }))
    const steps = (leg.steps || []).map((step, index) => ({
      id: `gm-step-${index}`,
      instruction: stripHtmlToText(step.instructions) || `Lanjutkan perjalanan sejauh ${step.distance?.text || ''}`,
      roadName: '',
      distanceMeters: step.distance?.value || 0,
      distanceText: step.distance?.text || '',
      durationSeconds: step.duration?.value || 0,
      durationText: step.duration?.text || '',
      maneuver: step.maneuver || (modeKey === 'WALKING' ? 'walk' : modeKey === 'TRANSIT' ? 'transit' : 'straight'),
      location: step.start_location ? { lat: step.start_location.lat(), lng: step.start_location.lng() } : null,
    }))

    return {
      source: 'google-maps',
      travelMode: modeKey,
      summary: route.summary || 'Rute Google Maps',
      distanceMeters: leg.distance?.value || 0,
      durationSeconds: leg.duration?.value || 0,
      path: path.length >= 2 ? path : [fromPoint, toPoint],
      steps,
    }
  } catch {
    return null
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
