import {
  getLandmassForDestination,
  haversineKm,
  resolveOriginLocation,
} from '../data/originCoordinates.js'
import {
  buildGoogleMapsDirectionsUrl,
  fetchGoogleDirectionsLeg,
  geocodeCityWithGoogle,
  isGoogleMapsConfigured,
} from './googleMapsService.js'

const routeCache = new Map()

export function formatDistanceLabel(meters) {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m'
  if (meters < 1000) return `${Math.round(meters)} m`
  const km = meters / 1000
  return km < 10 ? `${km.toFixed(1).replace('.', ',')} km` : `${Math.round(km).toLocaleString('id-ID')} km`
}

export function formatDurationLabel(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '1 mnt'
  const totalMinutes = Math.max(1, Math.round(seconds / 60))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes} mnt`
  if (minutes === 0) return `${hours} jam`
  return `${hours} jam ${minutes} mnt`
}

function modifierLabel(modifier) {
  switch (modifier) {
    case 'left':
    case 'sharp left':
      return 'kiri'
    case 'slight left':
      return 'serong kiri'
    case 'right':
    case 'sharp right':
      return 'kanan'
    case 'slight right':
      return 'serong kanan'
    case 'uturn':
      return 'putar balik'
    default:
      return 'lurus'
  }
}

export function translateOsrmStep(step, destinationName = 'tujuan') {
  const type = step?.maneuver?.type || 'continue'
  const modifier = step?.maneuver?.modifier || 'straight'
  const road = step?.name ? `Jl./Rute ${step.name}` : 'jalur utama'

  if (type === 'depart') {
    return step?.name ? `Mulai perjalanan di ${step.name}` : `Mulai perjalanan menuju ${destinationName}`
  }
  if (type === 'arrive') {
    return `Tiba di kawasan ${destinationName}`
  }
  if (step?.mode === 'ferry') {
    return `Naik penyeberangan feri menuju ${step?.name || destinationName}`
  }
  if (type === 'roundabout' || type === 'rotary') {
    const exit = step?.maneuver?.exit ? `keluar ke-${step.maneuver.exit} ` : ''
    return `Masuk bundaran lalu ambil ${exit}menuju ${road}`.trim()
  }
  if (type === 'fork' || type === 'off ramp' || type === 'on ramp') {
    return `Ambil jalur ${modifierLabel(modifier)} ke ${road}`
  }
  if (type === 'turn' || type === 'end of road') {
    if (modifier === 'uturn') return `Putar balik ke ${road}`
    return `Belok ${modifierLabel(modifier)} ke ${road}`
  }
  if (type === 'new name' || type === 'merge') {
    return `Lanjutkan mengikuti ${road}`
  }
  return step?.name ? `Lurus di ${step.name}` : 'Lanjutkan perjalanan lurus'
}

function mapOsrmManeuverIcon(step) {
  const type = step?.maneuver?.type || ''
  const modifier = step?.maneuver?.modifier || ''
  if (type === 'arrive') return 'arrive'
  if (type === 'depart') return 'depart'
  if (step?.mode === 'ferry') return 'ship'
  if (type === 'roundabout' || type === 'rotary') return 'roundabout'
  if (modifier.includes('left')) return 'left'
  if (modifier.includes('right')) return 'right'
  return 'straight'
}

export function buildCurvedArc(from, to, segments = 16) {
  const points = []
  const dLat = to.lat - from.lat
  const dLng = to.lng - from.lng
  const distance = Math.hypot(dLat, dLng) || 1
  const curveOffset = Math.min(2.2, distance * 0.14)
  const perpLat = (-dLng / distance) * curveOffset
  const perpLng = (dLat / distance) * curveOffset

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments
    const arc = Math.sin(Math.PI * t)
    points.push({
      lat: from.lat + dLat * t + perpLat * arc,
      lng: from.lng + dLng * t + perpLng * arc,
    })
  }
  return points
}

async function fetchOsrmRoadLeg(fromPoint, toPoint, toName, travelMode = 'DRIVING') {
  if (typeof fetch === 'undefined') return null
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null

  const profile = travelMode === 'WALKING' ? 'foot' : 'driving'
  const url = `https://router.project-osrm.org/route/v1/${profile}/${fromPoint.lng},${fromPoint.lat};${toPoint.lng},${toPoint.lat}?overview=full&geometries=geojson&steps=true`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 2800)

  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) return null
    const data = await response.json()
    const route = data?.routes?.[0]
    const leg = route?.legs?.[0]
    if (!route || !leg) return null

    const path = Array.isArray(route.geometry?.coordinates)
      ? route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }))
      : [fromPoint, toPoint]

    const steps = (leg.steps || [])
      .filter((step) => step.distance > 0 || step.maneuver?.type === 'arrive' || step.maneuver?.type === 'depart')
      .map((step, index) => ({
        id: `osrm-step-${index}`,
        instruction: translateOsrmStep(step, toName),
        roadName: step.name || '',
        distanceMeters: Math.round(step.distance || 0),
        distanceText: formatDistanceLabel(step.distance || 0),
        durationSeconds: Math.round(step.duration || 0),
        durationText: formatDurationLabel(step.duration || 0),
        maneuver: mapOsrmManeuverIcon(step),
        location: Array.isArray(step.maneuver?.location)
          ? { lat: step.maneuver.location[1], lng: step.maneuver.location[0] }
          : null,
      }))

    return {
      source: 'osrm-osm',
      travelMode,
      summary: leg.summary ? `Melalui ${leg.summary}` : 'Rute jalan utama',
      distanceMeters: Math.round(route.distance || 0),
      durationSeconds: Math.round(route.duration || 0),
      path: path.length >= 2 ? path : [fromPoint, toPoint],
      steps,
    }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export function buildFallbackMultimodalLeg(fromNode, toNode, existingTravelIn = null) {
  const straightKm = Math.max(1, haversineKm(fromNode, toNode))
  const sameIsland = fromNode.landmass && toNode.landmass && fromNode.landmass === toNode.landmass
  const roadMeters = Math.round(straightKm * (sameIsland ? 1.28 : 1.12) * 1000)

  const defaultHours = Number(existingTravelIn?.hours) > 0 ? Number(existingTravelIn.hours) : null
  const isFlight = !sameIsland && straightKm > 140
  const isSea = !sameIsland && !isFlight
  const estimatedHours = defaultHours || (isFlight ? Math.max(1.5, straightKm / 620 + 1.2) : isSea ? Math.max(1.5, straightKm / 35 + 0.5) : Math.max(0.5, straightKm / 55))
  const durationSeconds = Math.round(estimatedHours * 3600)

  const modeLabel = isFlight ? 'Pesawat + Transfer Darat' : isSea ? 'Kapal / Feri + Darat' : 'Jalur Darat'
  const legType = isFlight ? 'flight' : isSea ? 'sea' : 'road'

  const steps = isFlight
    ? [
        {
          id: 'mm-1',
          instruction: `Berangkat dari pusat kota ${fromNode.area || fromNode.label} menuju bandara terdekat`,
          roadName: 'Akses bandara',
          distanceMeters: 18000,
          distanceText: '± 18 km',
          durationSeconds: 2700,
          durationText: '± 45 mnt',
          maneuver: 'depart',
          location: { lat: fromNode.lat, lng: fromNode.lng },
        },
        {
          id: 'mm-2',
          instruction: `Penerbangan antarpulau menuju bandara terdekat dari ${toNode.area || toNode.label}`,
          roadName: 'Rute udara domestik',
          distanceMeters: Math.round(straightKm * 1000),
          distanceText: formatDistanceLabel(straightKm * 1000),
          durationSeconds: Math.max(3600, durationSeconds - 5400),
          durationText: formatDurationLabel(Math.max(3600, durationSeconds - 5400)),
          maneuver: 'flight',
          location: null,
        },
        {
          id: 'mm-3',
          instruction: `Transfer darat menuju kawasan utama ${toNode.label}`,
          roadName: `Akses menuju ${toNode.area || toNode.label}`,
          distanceMeters: 22000,
          distanceText: '± 22 km',
          durationSeconds: 2700,
          durationText: '± 45 mnt',
          maneuver: 'arrive',
          location: { lat: toNode.lat, lng: toNode.lng },
        },
      ]
    : isSea
      ? [
          {
            id: 'sea-1',
            instruction: `Menuju dermaga keberangkatan dari ${fromNode.area || fromNode.label}`,
            roadName: 'Akses pelabuhan',
            distanceMeters: Math.round(roadMeters * 0.25),
            distanceText: formatDistanceLabel(roadMeters * 0.25),
            durationSeconds: Math.round(durationSeconds * 0.25),
            durationText: formatDurationLabel(durationSeconds * 0.25),
            maneuver: 'depart',
            location: { lat: fromNode.lat, lng: fromNode.lng },
          },
          {
            id: 'sea-2',
            instruction: `Penyeberangan feri/kapal cepat menyeberangi selat menuju ${toNode.area || toNode.label}`,
            roadName: 'Lintas penyeberangan',
            distanceMeters: Math.round(roadMeters * 0.55),
            distanceText: formatDistanceLabel(roadMeters * 0.55),
            durationSeconds: Math.round(durationSeconds * 0.55),
            durationText: formatDurationLabel(durationSeconds * 0.55),
            maneuver: 'ship',
            location: null,
          },
          {
            id: 'sea-3',
            instruction: `Tiba di pelabuhan dan lanjut perjalanan darat ke ${toNode.label}`,
            roadName: `Jalur lokal ${toNode.area || ''}`.trim(),
            distanceMeters: Math.round(roadMeters * 0.2),
            distanceText: formatDistanceLabel(roadMeters * 0.2),
            durationSeconds: Math.round(durationSeconds * 0.2),
            durationText: formatDurationLabel(durationSeconds * 0.2),
            maneuver: 'arrive',
            location: { lat: toNode.lat, lng: toNode.lng },
          },
        ]
      : [
          {
            id: 'road-1',
            instruction: `Mulai perjalanan dari ${fromNode.label} mengikuti jalur utama provinsi`,
            roadName: `Rute menuju ${toNode.area || toNode.label}`,
            distanceMeters: Math.round(roadMeters * 0.5),
            distanceText: formatDistanceLabel(roadMeters * 0.5),
            durationSeconds: Math.round(durationSeconds * 0.5),
            durationText: formatDurationLabel(durationSeconds * 0.5),
            maneuver: 'depart',
            location: { lat: fromNode.lat, lng: fromNode.lng },
          },
          {
            id: 'road-2',
            instruction: `Masuk kawasan ${toNode.area || toNode.province} menuju titik tujuan ${toNode.label}`,
            roadName: `Kawasan ${toNode.label}`,
            distanceMeters: Math.round(roadMeters * 0.5),
            distanceText: formatDistanceLabel(roadMeters * 0.5),
            durationSeconds: Math.round(durationSeconds * 0.5),
            durationText: formatDurationLabel(durationSeconds * 0.5),
            maneuver: 'arrive',
            location: { lat: toNode.lat, lng: toNode.lng },
          },
        ]

  return {
    source: 'multimodal',
    legType,
    travelMode: modeLabel,
    summary: existingTravelIn?.mode ? `${modeLabel} (${existingTravelIn.mode})` : modeLabel,
    distanceMeters: roadMeters,
    durationSeconds,
    path: isFlight || isSea ? buildCurvedArc(fromNode, toNode) : [fromNode, toNode],
    steps,
  }
}

export async function computeTripRoutePlan({ originName = '', stops = [], travelMode = 'DRIVING' }) {
  const cleanStops = (
    await Promise.all(
      stops.map(async (stop, idx) => {
        const stopName = stop.name || stop.destination?.name || ''
        let coords = stop.customCoordinates || stop.destination?.coordinates
        if ((!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) && stopName && isGoogleMapsConfigured()) {
          coords = await geocodeCityWithGoogle(stopName)
        }
        if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) return null
        return {
          id: stop.id,
          type: 'stop',
          index: idx + 1,
          label: stopName,
          area: stop.area || stop.destination?.area || '',
          province: stop.province || stop.destination?.province || '',
          lat: coords.lat,
          lng: coords.lng,
          landmass: stop.landmass || getLandmassForDestination(stop.destination),
          stop,
        }
      }),
    )
  ).filter(Boolean)

  if (!cleanStops.length) {
    return {
      engine: isGoogleMapsConfigured() ? 'google-maps' : 'osrm-osm',
      waypoints: [],
      legs: [],
      totalDistanceMeters: 0,
      totalDurationSeconds: 0,
      fullGoogleMapsUrl: '',
    }
  }

  let originNode = resolveOriginLocation(originName)
  if (!originNode && originName && isGoogleMapsConfigured()) {
    const geocoded = await geocodeCityWithGoogle(originName)
    if (geocoded) {
      originNode = { ...geocoded, landmass: 'unknown', label: originName }
    }
  }

  const waypoints = []
  if (originNode) {
    waypoints.push({
      id: 'origin-point',
      type: 'origin',
      index: 0,
      label: originNode.name || originName,
      area: originNode.name || originName,
      province: 'Keberangkatan',
      lat: originNode.lat,
      lng: originNode.lng,
      landmass: originNode.landmass,
      stop: null,
    })
  }
  waypoints.push(...cleanStops)

  const legs = await Promise.all(
    waypoints.slice(0, -1).map(async (from, i) => {
      const to = waypoints[i + 1]
      const cacheKey = `${from.lat.toFixed(4)},${from.lng.toFixed(4)}|${to.lat.toFixed(4)},${to.lng.toFixed(4)}|${travelMode}|${isGoogleMapsConfigured() ? 'gm' : 'osrm'}`
      const existingTravelIn = to.stop?.travelIn || null

      let computed = routeCache.get(cacheKey) || null
      if (!computed) {
        const sameLandmass = from.landmass && to.landmass && from.landmass === to.landmass
        const straightKm = haversineKm(from, to)
        const isPracticalLandRoute = sameLandmass && straightKm <= 950 && !(travelMode === 'WALKING' && straightKm > 45)

        if (isGoogleMapsConfigured() && (isPracticalLandRoute || travelMode === 'TRANSIT')) {
          computed = await fetchGoogleDirectionsLeg(from, to, travelMode)
        }

        if (!computed && isPracticalLandRoute) {
          computed = await fetchOsrmRoadLeg(from, to, to.label, travelMode)
        }

        if (!computed) {
          computed = buildFallbackMultimodalLeg(from, to, existingTravelIn)
        }

        routeCache.set(cacheKey, computed)
      }

      const googleMapsUrl = buildGoogleMapsDirectionsUrl({
        origin: from,
        destination: to,
        travelMode: travelMode.toLowerCase(),
      })

      return {
        id: `leg-${from.id}-${to.id}`,
        index: i,
        from,
        to,
        ...computed,
        legType: computed.legType || (computed.source === 'multimodal' ? 'multimodal' : 'road'),
        googleMapsUrl,
      }
    }),
  )

  const usedGoogle = legs.some((leg) => leg.source === 'google-maps')
  const usedOsrm = legs.some((leg) => leg.source === 'osrm-osm')

  const totalDistanceMeters = legs.reduce((sum, leg) => sum + (leg.distanceMeters || 0), 0)
  const totalDurationSeconds = legs.reduce((sum, leg) => sum + (leg.durationSeconds || 0), 0)
  const fullGoogleMapsUrl = buildGoogleMapsDirectionsUrl({
    origin: waypoints[0],
    destination: waypoints[waypoints.length - 1],
    waypoints: waypoints.slice(1, -1),
    travelMode: travelMode.toLowerCase(),
  })

  return {
    engine: usedGoogle ? 'google-maps' : isGoogleMapsConfigured() ? 'google-maps' : usedOsrm ? 'osrm-osm' : 'multimodal',
    waypoints,
    legs,
    totalDistanceMeters,
    totalDurationSeconds,
    fullGoogleMapsUrl,
  }
}
