import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Car,
  Clock,
  ExternalLink,
  Footprints,
  Layers,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Route,
  TrainFront,
} from 'lucide-react'
import DirectionsPanel from './DirectionsPanel'
import { buildGoogleMapsPlaceUrl, isGoogleMapsConfigured, loadGoogleMapsApi } from '../../services/googleMapsService'
import {
  computeTripRoutePlan,
  formatDistanceLabel,
  formatDurationLabel,
} from '../../services/routingService'

const DARK_GOOGLE_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#181512' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#12100e' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#c6bdb1' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#332a21' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#78562e' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0d151b' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#1b261d' }] },
]

function sanitizeHtmlAttrText(value) {
  return String(value || '').replace(/[&<>"']/g, '')
}

export default function ItineraryMap({
  stops = [],
  origin = '',
  preferredTransport = 'sewa',
  selectedStopId: externalStopId = '',
  onSelectStop,
}) {
  const [internalStopId, setInternalStopId] = useState('')
  const [travelMode, setTravelMode] = useState(() =>
    preferredTransport === 'kereta' || preferredTransport === 'kapal' ? 'TRANSIT' : 'DRIVING',
  )
  const [mapStyle, setMapStyle] = useState('dark')
  const [activeLegIndex, setActiveLegIndex] = useState(0)
  const [activeStep, setActiveStep] = useState(null)
  const routeKey = `${origin}|${travelMode}|${stops.map((s) => s.id).join(',')}`
  const [routeState, setRouteState] = useState({ key: '', plan: null })
  const [googleMapFailed, setGoogleMapFailed] = useState(false)
  const [zoomPercent, setZoomPercent] = useState(100)

  const routePlan = routeState.key === routeKey ? routeState.plan : null
  const routeLoading = stops.length > 0 && routeState.key !== routeKey

  const selectedStopId = externalStopId || internalStopId || stops[0]?.id || ''
  const useGoogleEngine = isGoogleMapsConfigured() && !googleMapFailed

  const mapContainerRef = useRef(null)
  const leafletMapRef = useRef(null)
  const leafletLayerGroupRef = useRef(null)
  const leafletTileLayerRef = useRef(null)
  const googleMapRef = useRef(null)
  const googleOverlaysRef = useRef([])
  const directionsAnchorRef = useRef(null)

  const selectStop = useCallback(
    (stopId, legIdx = null) => {
      setInternalStopId(stopId)
      setActiveStep(null)
      onSelectStop?.(stopId)
      if (legIdx !== null && legIdx >= 0) {
        setActiveLegIndex(legIdx)
      } else if (routePlan?.legs?.length) {
        const matchedIdx = routePlan.legs.findIndex((leg) => leg.to?.id === stopId)
        if (matchedIdx >= 0) setActiveLegIndex(matchedIdx)
      }
    },
    [onSelectStop, routePlan],
  )

  // Hitung rute nyata (Google Directions API jika key tersedia, atau OSRM/OSM + multimoda)
  useEffect(() => {
    let cancelled = false
    computeTripRoutePlan({
      originName: origin,
      stops,
      travelMode,
    })
      .then((plan) => {
        if (cancelled) return
        setRouteState({ key: routeKey, plan })
        setActiveLegIndex((prev) => (prev < plan.legs.length ? prev : 0))
      })
      .catch(() => {
        if (!cancelled) setRouteState({ key: routeKey, plan: null })
      })
    return () => {
      cancelled = true
    }
  }, [origin, routeKey, stops, travelMode])

  const waypoints = useMemo(() => routePlan?.waypoints || [], [routePlan])
  const legs = useMemo(() => routePlan?.legs || [], [routePlan])

  const fitRouteBounds = useCallback(() => {
    if (!waypoints.length) return
    setZoomPercent(100)
    if (useGoogleEngine && googleMapRef.current && window.google?.maps) {
      const bounds = new window.google.maps.LatLngBounds()
      waypoints.forEach((pt) => bounds.extend({ lat: pt.lat, lng: pt.lng }))
      googleMapRef.current.fitBounds(bounds, 44)
      return
    }
    if (leafletMapRef.current) {
      const coords = waypoints.map((pt) => [pt.lat, pt.lng])
      if (coords.length === 1) {
        leafletMapRef.current.setView(coords[0], 11, { animate: false })
      } else {
        leafletMapRef.current.fitBounds(coords, { padding: [36, 44], animate: false })
      }
    }
  }, [useGoogleEngine, waypoints])

  const focusCoordinates = useCallback(
    (lat, lng, zoomLevel = 13) => {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return
      if (useGoogleEngine && googleMapRef.current) {
        googleMapRef.current.panTo({ lat, lng })
        googleMapRef.current.setZoom(zoomLevel)
        return
      }
      if (leafletMapRef.current) {
        leafletMapRef.current.setView([lat, lng], zoomLevel, { animate: true })
      }
    },
    [useGoogleEngine],
  )

  // Inisialisasi & pembaruan layer Leaflet (aktif ketika Google Maps Key belum disetel atau fallback)
  useEffect(() => {
    if (useGoogleEngine || !mapContainerRef.current) return undefined

    let map = leafletMapRef.current
    if (!map) {
      map = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: true,
        scrollWheelZoom: false,
      }).setView([-2.5, 118], 5)

      leafletMapRef.current = map
      leafletLayerGroupRef.current = L.layerGroup().addTo(map)
    }

    if (leafletTileLayerRef.current) {
      map.removeLayer(leafletTileLayerRef.current)
      leafletTileLayerRef.current = null
    }

    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      const tileUrl =
        mapStyle === 'street'
          ? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
          : 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      const attribution =
        mapStyle === 'street'
          ? '&copy; OpenStreetMap'
          : '&copy; OpenStreetMap &copy; CARTO'

      const tiles = L.tileLayer(tileUrl, {
        maxZoom: 18,
        attribution,
      })
      tiles.on('tileerror', () => {})
      tiles.addTo(map)
      leafletTileLayerRef.current = tiles
    }

    const layerGroup = leafletLayerGroupRef.current
    layerGroup.clearLayers()

    legs.forEach((leg, idx) => {
      const latlngs = (leg.path || []).map((pt) => [pt.lat, pt.lng])
      if (latlngs.length < 2) return
      const isCurrent = idx === activeLegIndex
      const isNonRoad = leg.legType === 'flight' || leg.legType === 'sea'

      const line = L.polyline(latlngs, {
        color: isCurrent ? '#EDBD7B' : '#B07C3E',
        weight: isCurrent ? 4.5 : 2.5,
        opacity: isCurrent ? 0.96 : 0.65,
        dashArray: isNonRoad ? '7 7' : isCurrent ? null : '4 5',
      })
      line.on('click', () => {
        setActiveLegIndex(idx)
        if (leg.to?.id) selectStop(leg.to.id, idx)
      })
      line.addTo(layerGroup)
    })

    waypoints.forEach((pt) => {
      const isOrigin = pt.type === 'origin'
      const isSelected = !isOrigin && pt.id === selectedStopId
      const badgeText = isOrigin ? 'A' : String(pt.index)
      const bg = isSelected ? '#EDBD7B' : isOrigin ? '#262019' : '#191512'
      const fg = isSelected ? '#12110E' : '#EDBD7B'
      const border = isSelected ? '#12110E' : '#B07C3E'

      const icon = L.divIcon({
        className: 'nusatrip-map-pin',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        html: `<span title="${sanitizeHtmlAttrText(pt.label)}" style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${bg};color:${fg};border:2px solid ${border};font-weight:700;font-size:12px;box-shadow:0 4px 12px rgba(0,0,0,0.55);">${badgeText}</span>`,
      })

      const marker = L.marker([pt.lat, pt.lng], { icon })
      marker.on('click', () => {
        if (!isOrigin) selectStop(pt.id)
      })
      marker.addTo(layerGroup)
    })

    if (activeStep?.location) {
      const stepIcon = L.divIcon({
        className: 'nusatrip-map-pin',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
        html: '<span style="display:block;width:18px;height:18px;border-radius:9999px;background:#9AD0B0;border:2px solid #12110E;box-shadow:0 0 0 4px rgba(154,208,176,0.35);"></span>',
      })
      L.marker([activeStep.location.lat, activeStep.location.lng], { icon: stepIcon }).addTo(layerGroup)
    }

    if (waypoints.length && !activeStep) {
      const coords = waypoints.map((pt) => [pt.lat, pt.lng])
      if (coords.length === 1) {
        map.setView(coords[0], 11, { animate: false })
      } else {
        map.fitBounds(coords, { padding: [36, 44], animate: false })
      }
    }

    return undefined
  }, [activeLegIndex, activeStep, legs, mapStyle, selectStop, selectedStopId, useGoogleEngine, waypoints])

  useEffect(() => {
    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove()
        leafletMapRef.current = null
      }
    }
  }, [])

  // Inisialisasi & pembaruan Google Maps JS API jika VITE_GOOGLE_MAPS_API_KEY aktif
  useEffect(() => {
    if (!useGoogleEngine || !mapContainerRef.current) return undefined
    let cancelled = false

    loadGoogleMapsApi()
      .then((maps) => {
        if (cancelled || !mapContainerRef.current) return

        if (!googleMapRef.current) {
          googleMapRef.current = new maps.Map(mapContainerRef.current, {
            center: { lat: -2.5, lng: 118 },
            zoom: 5,
            disableDefaultUI: true,
            gestureHandling: 'cooperative',
            mapTypeId: mapStyle === 'street' ? 'hybrid' : 'roadmap',
            styles: mapStyle === 'dark' ? DARK_GOOGLE_STYLES : undefined,
          })
        } else {
          googleMapRef.current.setOptions({
            mapTypeId: mapStyle === 'street' ? 'hybrid' : 'roadmap',
            styles: mapStyle === 'dark' ? DARK_GOOGLE_STYLES : undefined,
          })
        }

        const map = googleMapRef.current
        googleOverlaysRef.current.forEach((overlay) => overlay.setMap(null))
        googleOverlaysRef.current = []

        legs.forEach((leg, idx) => {
          const isCurrent = idx === activeLegIndex
          const isNonRoad = leg.legType === 'flight' || leg.legType === 'sea'
          const polyline = new maps.Polyline({
            path: leg.path || [],
            geodesic: isNonRoad,
            strokeColor: isCurrent ? '#EDBD7B' : '#B07C3E',
            strokeOpacity: isCurrent ? 0.96 : 0.55,
            strokeWeight: isCurrent ? 4.5 : 2.5,
            map,
          })
          polyline.addListener('click', () => {
            setActiveLegIndex(idx)
            if (leg.to?.id) selectStop(leg.to.id, idx)
          })
          googleOverlaysRef.current.push(polyline)
        })

        waypoints.forEach((pt) => {
          const isOrigin = pt.type === 'origin'
          const isSelected = !isOrigin && pt.id === selectedStopId
          const marker = new maps.Marker({
            position: { lat: pt.lat, lng: pt.lng },
            map,
            title: pt.label,
            label: {
              text: isOrigin ? 'A' : String(pt.index),
              color: isSelected ? '#12110E' : '#EDBD7B',
              fontWeight: '700',
              fontSize: '12px',
            },
            icon: {
              path: maps.SymbolPath.CIRCLE,
              scale: isSelected ? 14 : 12,
              fillColor: isSelected ? '#EDBD7B' : '#191512',
              fillOpacity: 1,
              strokeColor: isSelected ? '#12110E' : '#B07C3E',
              strokeWeight: 2,
            },
          })
          marker.addListener('click', () => {
            if (!isOrigin) selectStop(pt.id)
          })
          googleOverlaysRef.current.push(marker)
        })

        if (activeStep?.location) {
          const stepPin = new maps.Marker({
            position: activeStep.location,
            map,
            title: activeStep.instruction,
            icon: {
              path: maps.SymbolPath.CIRCLE,
              scale: 7,
              fillColor: '#9AD0B0',
              fillOpacity: 1,
              strokeColor: '#12110E',
              strokeWeight: 2,
            },
          })
          googleOverlaysRef.current.push(stepPin)
        }

        if (waypoints.length && !activeStep) {
          const bounds = new maps.LatLngBounds()
          waypoints.forEach((pt) => bounds.extend({ lat: pt.lat, lng: pt.lng }))
          map.fitBounds(bounds, 44)
        }
      })
      .catch(() => {
        if (!cancelled) setGoogleMapFailed(true)
      })

    return () => {
      cancelled = true
    }
  }, [activeLegIndex, activeStep, legs, mapStyle, selectStop, selectedStopId, useGoogleEngine, waypoints])

  const handleZoomIn = () => {
    setZoomPercent((value) => Math.min(200, value + 25))
    if (useGoogleEngine && googleMapRef.current) {
      googleMapRef.current.setZoom((googleMapRef.current.getZoom() || 6) + 1)
    } else if (leafletMapRef.current) {
      leafletMapRef.current.zoomIn()
    }
  }

  const handleZoomOut = () => {
    setZoomPercent((value) => Math.max(100, value - 25))
    if (useGoogleEngine && googleMapRef.current) {
      googleMapRef.current.setZoom(Math.max(4, (googleMapRef.current.getZoom() || 6) - 1))
    } else if (leafletMapRef.current) {
      leafletMapRef.current.zoomOut()
    }
  }

  const activeWaypoint = waypoints.find((pt) => pt.id === selectedStopId) || waypoints[waypoints.length - 1] || null
  const activeStopIndex = stops.findIndex((s) => s.id === selectedStopId)
  const activeStop = activeStopIndex >= 0 ? stops[activeStopIndex] : stops[0] || null
  const activeLeg = legs.find((leg) => leg.to?.id === selectedStopId) || legs[activeLegIndex] || null
  const firstActivity = activeStop?.activities?.[0] || null
  const activeStopMapsUrl = activeWaypoint
    ? buildGoogleMapsPlaceUrl(activeWaypoint.label, activeWaypoint)
    : ''

  return (
    <section
      className="rounded-panel border border-line bg-paper p-4 shadow-soft sm:p-5"
      aria-labelledby="judul-peta"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="judul-peta" className="font-sans text-[0.95rem] font-bold text-navy">
            Peta rute
          </h2>
          <p className="mt-0.5 text-[0.74rem] text-muted">
            {useGoogleEngine
              ? 'Google Maps API & Petunjuk Jalan Interaktif'
              : 'Peta Jalan Interaktif & Integrasi Google Maps'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {routeLoading ? (
            <span className="rounded-pill border border-line bg-canvas px-2.5 py-1 text-[0.7rem] text-muted">
              Menghitung rute...
            </span>
          ) : routePlan?.totalDistanceMeters ? (
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-canvas px-2.5 py-1 text-[0.7rem] text-navy">
              <Route aria-hidden="true" className="h-3 w-3 text-ocean" />
              <strong className="text-ocean">{formatDistanceLabel(routePlan.totalDistanceMeters)}</strong>
              <span>· {formatDurationLabel(routePlan.totalDurationSeconds)}</span>
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 rounded-pill border border-ocean/35 bg-ice px-2.5 py-1 text-[0.7rem] font-medium text-ocean">
            <Navigation aria-hidden="true" className="h-3 w-3" strokeWidth={2} />
            {useGoogleEngine ? 'Google Maps API' : 'OSRM + Google Maps'}
          </span>
        </div>
      </div>

      {/* Mode Perjalanan & Akses Google Maps Lengkap */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Mode rute navigasi">
          {[
            { id: 'DRIVING', label: 'Mobil / Darat', icon: Car },
            { id: 'WALKING', label: 'Jalan kaki', icon: Footprints },
            { id: 'TRANSIT', label: 'Transit / Umum', icon: TrainFront },
          ].map(({ id, label, icon: Icon }) => {
            const active = travelMode === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTravelMode(id)}
                aria-pressed={active}
                className={`pressable inline-flex min-h-[34px] items-center gap-1.5 rounded-control border px-2.5 py-1 text-[0.72rem] font-medium transition-colors ${
                  active
                    ? 'border-ocean bg-ice text-ocean'
                    : 'border-line bg-canvas text-body hover:border-ocean/50 hover:text-navy'
                }`}
              >
                <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            )
          })}
        </div>

        {routePlan?.fullGoogleMapsUrl ? (
          <a
            href={routePlan.fullGoogleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="pressable inline-flex min-h-[34px] items-center gap-1.5 rounded-btn border border-ocean/45 bg-ice px-2.5 py-1 text-[0.72rem] font-semibold text-ocean hover:border-ocean"
          >
            <span>Buka rute lengkap di Google Maps</span>
            <ExternalLink aria-hidden="true" className="h-3 w-3" />
          </a>
        ) : null}
      </div>

      {/* Viewport Peta + Overlay Ringkas */}
      <div className="relative mt-2.5 h-[240px] w-full overflow-hidden rounded-card border border-line bg-canvas sm:h-[265px]">
        <div
          ref={mapContainerRef}
          className="h-full w-full"
          role="application"
          aria-label={`Peta interaktif rute melewati ${stops.map((s) => s.destination?.name || s.name).join(', ')}`}
        />

        {/* Overlay Atas Kanan: Kontrol Gaya & Fokus Peta */}
        <div className="pointer-events-none absolute right-2.5 top-2.5 z-[400] flex flex-col gap-1.5">
          <div className="pointer-events-auto flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setMapStyle((prev) => (prev === 'dark' ? 'street' : 'dark'))}
              aria-label="Ubah tampilan peta"
              title={useGoogleEngine ? 'Beralih Peta / Satelit' : 'Beralih Tema Gelap / Jalan'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-line bg-paper/92 text-ocean shadow-soft backdrop-blur-md hover:bg-ice"
            >
              <Layers aria-hidden="true" className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={fitRouteBounds}
              aria-label="Pusatkan seluruh rute"
              title="Pusatkan seluruh rute"
              className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-line bg-paper/92 text-ocean shadow-soft backdrop-blur-md hover:bg-ice"
            >
              <LocateFixed aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Overlay Bawah Ringkas: Detail Titik Terpilih */}
        {activeStop ? (
          <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-[400]">
            <article
              aria-label="Overlay detail titik terpilih"
              className="pointer-events-auto rounded-card border border-ocean/45 bg-canvas/90 px-3 py-2.5 shadow-panel backdrop-blur-md"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 truncate text-[0.68rem] font-bold uppercase tracking-wider text-ocean">
                    <MapPin aria-hidden="true" className="h-3 w-3 shrink-0" />
                    <span>
                      Titik {activeStopIndex >= 0 ? activeStopIndex + 1 : 1} · {activeStop.area}, {activeStop.province}
                    </span>
                  </p>
                  <p className="truncate font-display text-[0.98rem] leading-snug text-ivory">
                    {activeStop.destination?.name || activeStop.name}
                  </p>
                </div>

                {activeStopMapsUrl ? (
                  <a
                    href={activeStopMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pressable inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-control border border-ocean/50 bg-paper px-2 py-1 text-[0.68rem] font-semibold text-ocean hover:bg-ice"
                  >
                    <span>Maps</span>
                    <ExternalLink aria-hidden="true" className="h-2.5 w-2.5" />
                  </a>
                ) : null}
              </div>

              {(activeLeg || firstActivity) ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.68rem] text-body">
                  {activeLeg ? (
                    <span className="inline-flex items-center gap-1">
                      <Navigation aria-hidden="true" className="h-3 w-3 text-ocean" />
                      Dari {activeLeg.from.type === 'origin' ? activeLeg.from.label : activeLeg.from.area}:{' '}
                      <strong className="text-navy">{formatDistanceLabel(activeLeg.distanceMeters)}</strong> (
                      {formatDurationLabel(activeLeg.durationSeconds)})
                    </span>
                  ) : null}
                  {firstActivity ? (
                    <span className="inline-flex items-center gap-1 truncate text-muted">
                      <Clock aria-hidden="true" className="h-3 w-3 text-ocean" />
                      {firstActivity.startTime || '08:00'} · {firstActivity.title}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </article>
          </div>
        ) : null}
      </div>

      {/* Pemilih Titik + Kontrol Zoom dalam satu bar terstruktur */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
        <ol className="flex flex-wrap gap-1.5 text-[0.76rem] text-body">
          {stops.map((stop, index) => {
            const isSelected = selectedStopId === stop.id
            const label = stop.destination?.name ?? stop.name
            const legIndex = legs.findIndex((leg) => leg.to?.id === stop.id)
            return (
              <li key={stop.id}>
                <button
                  type="button"
                  aria-label={`Pilih ${index + 1}. ${label}`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    selectStop(stop.id, legIndex >= 0 ? legIndex : null)
                    if (stop.destination?.coordinates) {
                      focusCoordinates(stop.destination.coordinates.lat, stop.destination.coordinates.lng, 11)
                    }
                  }}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-control border px-2.5 py-1 text-left transition-colors ${
                    isSelected
                      ? 'border-ocean bg-ice font-bold text-ocean'
                      : 'border-line bg-paper hover:border-ocean/50 hover:text-ocean'
                  }`}
                >
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill text-[0.68rem] font-bold transition-colors ${
                      isSelected ? 'bg-action text-canvas' : 'bg-ice text-ocean'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="max-w-[9.5rem] truncate">{label}</span>
                </button>
              </li>
            )
          })}
        </ol>

        <div className="flex items-center gap-1.5 text-[0.74rem] text-body">
          <button
            type="button"
            aria-label="Perbesar peta"
            disabled={zoomPercent >= 200}
            onClick={handleZoomIn}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line bg-paper text-ocean hover:bg-ice disabled:opacity-40"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
          <button
            type="button"
            aria-label="Perkecil peta"
            disabled={zoomPercent <= 100}
            onClick={handleZoomOut}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line bg-paper text-ocean hover:bg-ice disabled:opacity-40"
          >
            <Minus aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
          <span className="ml-1 whitespace-nowrap">Zoom {zoomPercent}%</span>
        </div>
      </div>

      <p role="status" className="mt-2 text-xs text-muted">
        {activeStop
          ? `Dipilih: ${activeStopIndex >= 0 ? activeStopIndex + 1 : 1}. ${activeStop.destination?.name || activeStop.name}`
          : 'Pilih nomor untuk menyorot destinasi.'}
      </p>

      {/* Petunjuk Jalan Rapi dengan Tab Segmen & Scroll Area Terbatas */}
      <div ref={directionsAnchorRef}>
        <DirectionsPanel
          legs={legs}
          activeLegIndex={activeLegIndex}
          activeStepId={activeStep ? `${legs[activeLegIndex]?.id}:${activeStep.id}` : ''}
          onSelectLeg={(idx, focusMap) => {
            setActiveLegIndex(idx)
            const leg = legs[idx]
            if (leg?.to?.type === 'stop') {
              setInternalStopId(leg.to.id)
              onSelectStop?.(leg.to.id)
            }
            if (focusMap && leg?.from && leg?.to) {
              if (useGoogleEngine && googleMapRef.current && window.google?.maps) {
                const bounds = new window.google.maps.LatLngBounds()
                ;(leg.path || [leg.from, leg.to]).forEach((pt) => bounds.extend({ lat: pt.lat, lng: pt.lng }))
                googleMapRef.current.fitBounds(bounds, 44)
              } else if (leafletMapRef.current) {
                const pts = (leg.path || [leg.from, leg.to]).map((pt) => [pt.lat, pt.lng])
                leafletMapRef.current.fitBounds(pts, { padding: [36, 44], animate: true })
              }
            }
          }}
          onSelectStep={(legIdx, step) => {
            setActiveLegIndex(legIdx)
            setActiveStep(step)
            if (step.location) {
              focusCoordinates(step.location.lat, step.location.lng, 15)
            }
          }}
        />
      </div>

      {!useGoogleEngine ? (
        <p className="mt-3 rounded-control border border-line/80 bg-subtle/50 px-3 py-2 text-[0.7rem] leading-relaxed text-muted">
          Peta aktif memakai rute jalan OpenStreetMap/OSRM dan tautan Google Maps langsung. Isi{' '}
          <code className="text-ocean">VITE_GOOGLE_MAPS_API_KEY</code> di <code className="text-ocean">.env</code>{' '}
          untuk peta interaktif Google Maps JavaScript &amp; Directions API penuh.
        </p>
      ) : null}
    </section>
  )
}
