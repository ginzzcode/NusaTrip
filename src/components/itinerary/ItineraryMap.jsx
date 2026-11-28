import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Car,
  ExternalLink,
  Footprints,
  Layers,
  LocateFixed,
  MapPin,
  Navigation,
  Route,
  TrainFront,
} from 'lucide-react'
import DirectionsPanel from './DirectionsPanel'
import MapWaypointCard from './MapWaypointCard'
import {
  buildGoogleMapsPlaceUrl,
  isGoogleMapsConfigured,
  loadGoogleMapsApi,
  onGoogleMapsAuthFailure,
} from '../../services/googleMapsService'
import {
  computeTripRoutePlan,
  formatDistanceLabel,
  formatDurationLabel,
} from '../../services/routingService'

const WARM_GOOGLE_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#f7f6e3' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#4e351e' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#dfd8ba' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#d7e3d3' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#dce4d1' }] },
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
  const [mapStyle, setMapStyle] = useState('warm')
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

  const googleContainerRef = useRef(null)
  const leafletContainerRef = useRef(null)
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

  useEffect(() => {
    if (useGoogleEngine || !leafletContainerRef.current) return undefined

    let map = leafletMapRef.current
    if (!map) {
      map = L.map(leafletContainerRef.current, {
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
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; OpenStreetMap contributors',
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
        color: isCurrent ? '#546745' : '#6C5234',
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
      const bg = isSelected ? '#546745' : isOrigin ? '#4E351E' : '#F7F6E3'
      const fg = isSelected || isOrigin ? '#F7F6E3' : '#4E351E'
      const border = isSelected ? '#4E351E' : '#546745'

      const icon = L.divIcon({
        className: 'nusatrip-map-pin',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        html: `<span title="${sanitizeHtmlAttrText(pt.label)}" style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${bg};color:${fg};border:2px solid ${border};font-weight:700;font-size:12px;box-shadow:0 4px 10px rgba(78,53,30,0.28);">${badgeText}</span>`,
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
        html: '<span style="display:block;width:18px;height:18px;border-radius:9999px;background:#546745;border:2px solid #F7F6E3;box-shadow:0 0 0 4px rgba(84,103,69,0.32);"></span>',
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
    return onGoogleMapsAuthFailure(() => {
      googleMapRef.current = null
      googleOverlaysRef.current = []
      setGoogleMapFailed(true)
    })
  }, [])

  useEffect(() => {
    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove()
        leafletMapRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (!useGoogleEngine || !googleContainerRef.current) return undefined
    let cancelled = false

    loadGoogleMapsApi()
      .then((maps) => {
        if (cancelled || !googleContainerRef.current) return

        if (!googleMapRef.current) {
          googleMapRef.current = new maps.Map(googleContainerRef.current, {
            center: { lat: -2.5, lng: 118 },
            zoom: 5,
            disableDefaultUI: true,
            gestureHandling: 'cooperative',
            mapTypeId: mapStyle === 'street' ? 'hybrid' : 'roadmap',
            styles: mapStyle === 'warm' ? WARM_GOOGLE_STYLES : undefined,
          })
        } else {
          googleMapRef.current.setOptions({
            mapTypeId: mapStyle === 'street' ? 'hybrid' : 'roadmap',
            styles: mapStyle === 'warm' ? WARM_GOOGLE_STYLES : undefined,
          })
        }

        const map = googleMapRef.current
        googleOverlaysRef.current.forEach((overlay) => overlay.setMap(null))
        googleOverlaysRef.current = []

        legs.forEach((leg, idx) => {
          const isCurrent = idx === activeLegIndex
          const isNonRoad = leg.legType === 'flight' || leg.legType === 'sea'
          const path = leg.path || []
          const casing = new maps.Polyline({
            path,
            geodesic: isNonRoad,
            strokeColor: '#F7F6E3',
            strokeOpacity: isCurrent ? 0.9 : 0.5,
            strokeWeight: isCurrent ? 7 : 4.5,
            zIndex: isCurrent ? 9 : 4,
            map,
          })
          const polyline = new maps.Polyline({
            path,
            geodesic: isNonRoad,
            strokeColor: isCurrent ? '#546745' : '#6C5234',
            strokeOpacity: isCurrent ? 0.98 : 0.72,
            strokeWeight: isCurrent ? 4.2 : 2.5,
            zIndex: isCurrent ? 10 : 5,
            map,
          })
          polyline.addListener('click', () => {
            setActiveLegIndex(idx)
            if (leg.to?.id) selectStop(leg.to.id, idx)
          })
          googleOverlaysRef.current.push(casing, polyline)
        })

        waypoints.forEach((pt) => {
          const isOrigin = pt.type === 'origin'
          const isSelected = !isOrigin && pt.id === selectedStopId
          const marker = new maps.Marker({
            position: { lat: pt.lat, lng: pt.lng },
            map,
            title: pt.label,
            zIndex: isSelected ? 200 : isOrigin ? 120 : 100,
            label: {
              text: isOrigin ? 'A' : String(pt.index),
              color: isSelected || isOrigin ? '#F7F6E3' : '#4E351E',
              fontWeight: '700',
              fontSize: '12px',
            },
            icon: {
              path: maps.SymbolPath.CIRCLE,
              scale: isSelected ? 15 : 13,
              fillColor: isSelected ? '#546745' : isOrigin ? '#4E351E' : '#F7F6E3',
              fillOpacity: 1,
              strokeColor: isSelected ? '#4E351E' : '#546745',
              strokeWeight: 2.2,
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
            zIndex: 250,
            icon: {
              path: maps.SymbolPath.CIRCLE,
              scale: 7,
              fillColor: '#546745',
              fillOpacity: 1,
              strokeColor: '#F7F6E3',
              strokeWeight: 2,
            },
          })
          googleOverlaysRef.current.push(stepPin)
        }

        if (waypoints.length === 1 && !activeStep) {
          map.setCenter({ lat: waypoints[0].lat, lng: waypoints[0].lng })
          map.setZoom(11)
        } else if (waypoints.length > 1 && !activeStep) {
          const bounds = new maps.LatLngBounds()
          waypoints.forEach((pt) => bounds.extend({ lat: pt.lat, lng: pt.lng }))
          map.fitBounds(bounds, { top: 44, right: 44, bottom: 32, left: 32 })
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
  const activeStopMapsUrl = activeWaypoint ? buildGoogleMapsPlaceUrl(activeWaypoint.label, activeWaypoint) : ''

  return (
    <section aria-labelledby="judul-peta" data-ai-component="RouteMapWidget">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="judul-peta" className="text-[15px] font-bold text-cafe-noir">
            Peta Rute &amp; Petunjuk Jalan
          </h2>
          <p className="text-xs text-coffee">
            {useGoogleEngine
              ? 'Google Maps API & Petunjuk Jalan Interaktif'
              : 'Peta Jalan Interaktif & Integrasi Google Maps'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {routeLoading ? (
            <span className="badge">Menghitung rute...</span>
          ) : routePlan?.totalDistanceMeters ? (
            <span className="badge">
              <Route aria-hidden="true" className="h-3 w-3" />
              <span>
                {formatDistanceLabel(routePlan.totalDistanceMeters)} ·{' '}
                {formatDurationLabel(routePlan.totalDurationSeconds)}
              </span>
            </span>
          ) : null}
          <span className="badge badge-coffee">
            <Navigation aria-hidden="true" className="h-3 w-3" strokeWidth={2} />
            {useGoogleEngine
              ? routePlan?.engine === 'google-maps'
                ? 'Google Maps'
                : 'Google + OSRM'
              : 'OSRM + Maps'}
          </span>
        </div>
      </div>

      {/* Mode Perjalanan */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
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
                className={`chip ${active ? 'active' : ''}`}
              >
                <Icon aria-hidden="true" className="h-3 w-3" />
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
            className="btn btn-outline btn-sm"
          >
            <span>Buka rute lengkap di Google Maps</span>
            <ExternalLink aria-hidden="true" className="h-3 w-3" />
          </a>
        ) : null}
      </div>

      {/* Viewport Peta */}
      <div className="relative mt-2.5 h-[225px] w-full overflow-hidden rounded-[16px] border border-grullo/50 bg-old-lace sm:h-[245px]">
        <div
          ref={googleContainerRef}
          className={useGoogleEngine ? 'h-full w-full' : 'hidden'}
          role={useGoogleEngine ? 'application' : undefined}
          aria-hidden={!useGoogleEngine}
          aria-label={
            useGoogleEngine
              ? `Peta interaktif rute melewati ${stops.map((s) => s.destination?.name || s.name).join(', ')}`
              : undefined
          }
        />
        {!useGoogleEngine ? (
          <div
            ref={leafletContainerRef}
            className={`h-full w-full ${mapStyle === 'warm' ? 'leaflet-warm-tiles' : ''}`}
            role="application"
            aria-label={`Peta interaktif rute melewati ${stops.map((s) => s.destination?.name || s.name).join(', ')}`}
          />
        ) : null}

        {activeStop ? (
          <div className="pointer-events-none absolute left-2.5 top-2.5 z-[400] max-w-[calc(100%-4.5rem)]">
            <span className="inline-flex items-center gap-1.5 truncate rounded-pill border border-ebony/40 bg-old-lace/95 px-2.5 py-1 text-[11px] font-semibold text-cafe-noir shadow-hair backdrop-blur-md">
              <MapPin aria-hidden="true" className="h-3 w-3 shrink-0 text-ebony" />
              <span className="truncate">
                Titik {activeStopIndex >= 0 ? activeStopIndex + 1 : 1} · {activeStop.destination?.name || activeStop.name}
              </span>
            </span>
          </div>
        ) : null}

        <div className="pointer-events-none absolute right-2.5 top-2.5 z-[400] flex flex-col gap-1.5">
          <div className="pointer-events-auto flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setMapStyle((prev) => (prev === 'warm' ? 'street' : 'warm'))}
              aria-label="Ubah tampilan peta"
              title="Ubah gaya peta"
              className="icon-circle-btn h-8 w-8"
            >
              <Layers aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={fitRouteBounds}
              aria-label="Pusatkan seluruh rute"
              title="Pusatkan seluruh rute"
              className="icon-circle-btn h-8 w-8"
            >
              <LocateFixed aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <MapWaypointCard
        activeStop={activeStop}
        activeStopIndex={activeStopIndex}
        activeStopMapsUrl={activeStopMapsUrl}
        activeLeg={activeLeg}
        firstActivity={firstActivity}
        stops={stops}
        selectedStopId={selectedStopId}
        legs={legs}
        zoomPercent={zoomPercent}
        onSelectStop={(stop, legIndex) => {
          selectStop(stop.id, legIndex)
          if (stop.destination?.coordinates) {
            focusCoordinates(stop.destination.coordinates.lat, stop.destination.coordinates.lng, 11)
          }
        }}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
      />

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
    </section>
  )
}
