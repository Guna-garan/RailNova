import 'maplibre-gl/dist/maplibre-gl.css'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { Map as MapLibreMap, Marker, setWorkerUrl, type StyleSpecification } from 'maplibre-gl'
import { useEffect, useRef, useState } from 'react'
import { useAccessibility } from '../store/accessibility'
import type { Tracking } from '../types/api'

// MapLibre v6 looks for its worker next to the library bundle, but Vite emits the
// worker as a separate hashed asset. Point MapLibre at that asset explicitly.
// The revision query avoids an older cached response with the wrong MIME type.
setWorkerUrl(`${maplibreWorkerUrl}?v=2`)

type LngLat = [number, number]
type BaseStyle = 'street' | 'satellite' | 'minimal'

const OSM_TILES = ['https://tile.openstreetmap.org/{z}/{x}/{y}.png']
const ESRI_SATELLITE_TILES = [
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
]

function buildStyle(base: BaseStyle, bg: string): StyleSpecification {
  if (base === 'street') {
    return {
      version: 8,
      sources: {
        osm: {
          type: 'raster',
          tiles: OSM_TILES,
          tileSize: 256,
          maxzoom: 19,
          attribution: '© OpenStreetMap contributors',
        },
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': bg } },
        { id: 'osm-tiles', type: 'raster', source: 'osm', paint: { 'raster-opacity': 0.96 } },
      ],
    }
  }
  if (base === 'satellite') {
    return {
      version: 8,
      sources: {
        esri: {
          type: 'raster',
          tiles: ESRI_SATELLITE_TILES,
          tileSize: 256,
          maxzoom: 18,
          attribution: 'Imagery © Esri',
        },
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#091220' } },
        { id: 'esri-tiles', type: 'raster', source: 'esri' },
      ],
    }
  }
  return {
    version: 8,
    sources: {},
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': bg } }],
  }
}

function boundsFor(tracking: Tracking): [LngLat, LngLat] {
  const points: LngLat[] = tracking.stops.map((s) => [s.longitude, s.latitude])
  if (tracking.position) points.push([tracking.position.longitude, tracking.position.latitude])
  if (points.length === 0) return [[68, 6], [98, 36]]
  const lons = points.map((p) => p[0])
  const lats = points.map((p) => p[1])
  return [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]]
}

/**
 * Interactive 2D railway route map powered by MapLibre GL.
 * Supports real OpenStreetMap Street tiles, Esri World Imagery Satellite tiles (no API key needed),
 * and a clean Minimal offline fallback. Every control is a real accessible button.
 */
export default function RouteMap({ tracking }: { tracking: Tracking }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<MapLibreMap | null>(null)
  const trainMarker = useRef<Marker | null>(null)
  const [failed, setFailed] = useState(false)
  const [follow, setFollow] = useState(false)
  const [baseStyle, setBaseStyle] = useState<BaseStyle>('street')
  const reducePref = useAccessibility((s) => s.prefs.reducedMotion)
  const reduced =
    reducePref ||
    (typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const light = useAccessibility((s) => s.theme) === 'light'
  const darkMap = baseStyle === 'satellite' || !light
  const palette = darkMap
    ? { canvas: '#0B1220', line: '#5B9CFF', passed: '#38D6E6', dot: '#0B1220', ring: '#F2F6FF', label: '#F2F6FF', halo: '#060A14', labelBg: 'rgba(6,10,20,0.78)' }
    : { canvas: '#EAF0FB', line: '#1E5BEA', passed: '#0E7490', dot: '#FFFFFF', ring: '#0C1526', label: '#0C1526', halo: '#FFFFFF', labelBg: 'rgba(255,255,255,0.88)' }

  useEffect(() => {
    const container = box.current
    if (!container) return
    const trainAt: LngLat = [tracking.position.longitude, tracking.position.latitude]
    const routePoints: LngLat[] = tracking.stops.map((s) => [s.longitude, s.latitude])
    const passedIndex = tracking.stops.reduce((acc, s, i) => (s.state === 'PASSED' || s.state === 'CURRENT' ? i : acc), -1)
    const completedPoints: LngLat[] =
      passedIndex >= 0
        ? [...tracking.stops.slice(0, passedIndex + 1).map((s) => [s.longitude, s.latitude] as LngLat), trainAt]
        : []

    let m: MapLibreMap
    try {
      m = new MapLibreMap({
        container,
        style: buildStyle(baseStyle, palette.canvas),
        center: trainAt,
        zoom: 6,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
      })
    } catch {
      setFailed(true)
      return
    }
    map.current = m

    const fit = (duration = 0, maxZoom = 11) => {
      m.fitBounds(boundsFor(tracking), { padding: 72, maxZoom, duration })
    }
    fit(0, 8)

    m.on('load', () => {
      if (routePoints.length >= 2 && !m.getSource('route')) {
        m.addSource('route', {
          type: 'geojson',
          data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: routePoints } },
        })
        m.addLayer({
          id: 'route-casing',
          type: 'line',
          source: 'route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': palette.halo, 'line-width': 9, 'line-opacity': 0.72 },
        })
        m.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': palette.line, 'line-width': 4 },
        })
      }
      if (completedPoints.length >= 2 && !m.getSource('route-completed')) {
        m.addSource('route-completed', {
          type: 'geojson',
          data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: completedPoints } },
        })
        m.addLayer({
          id: 'route-completed-line',
          type: 'line',
          source: 'route-completed',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': palette.passed, 'line-width': 5 },
        })
      }
      fit(0)
    })

    // Alternate station labels left and right so adjacent stops (e.g. Chennai Egmore / Tambaram)
    // stay crisp and readable instead of overlapping each other or the train dot.
    tracking.stops.forEach((s, i) => {
      const el = document.createElement('div')
      el.setAttribute('aria-hidden', 'true')
      el.title = `${s.name} (${s.code}) — ${s.stateLabel}`
      const isCurrent = s.state === 'CURRENT'
      const isPassed = s.state === 'PASSED'
      const dotColor = isCurrent ? palette.passed : isPassed ? palette.line : palette.dot
      el.style.cssText = `position:absolute;top:0;left:0;width:${isCurrent ? 15 : 12}px;height:${isCurrent ? 15 : 12}px;border-radius:9999px;background:${dotColor};border:2.5px solid ${palette.ring};box-sizing:content-box;box-shadow:0 1px 4px rgba(0,0,0,0.35);`
      const label = document.createElement('span')
      label.textContent = s.name
      const placeLeft = i % 2 === 1
      const horizontal = placeLeft ? 'right:18px;text-align:right;' : 'left:18px;text-align:left;'
      label.style.cssText = `position:absolute;top:50%;transform:translateY(-50%);${horizontal}white-space:nowrap;pointer-events:none;padding:2px 6px;border-radius:6px;background:${palette.labelBg};border:1px solid ${palette.halo};font:600 11px/1.25 Inter Variable,system-ui,sans-serif;color:${palette.label};box-shadow:0 2px 6px rgba(0,0,0,0.18);`
      el.appendChild(label)
      new Marker({ element: el, anchor: 'center' }).setLngLat([s.longitude, s.latitude]).addTo(m)
    })

    const train = document.createElement('div')
    train.setAttribute('aria-hidden', 'true')
    train.title = `${tracking.trainName} (${tracking.trainNumber})`
    train.style.cssText = `position:absolute;top:0;left:0;width:20px;height:20px;border-radius:9999px;background:${palette.line};border:3px solid #FFFFFF;box-shadow:0 0 0 5px ${palette.line}66, 0 4px 12px rgba(0,0,0,0.45);z-index:10;`
    trainMarker.current = new Marker({ element: train, anchor: 'center' }).setLngLat(trainAt).addTo(m)

    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => m.resize()) : null
    resizeObserver?.observe(container)

    return () => {
      resizeObserver?.disconnect()
      trainMarker.current = null
      map.current = null
      m.remove()
    }
    // Rebuilt when train, theme, or base map layer changes; live updates only move the marker.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracking.trainId, light, baseStyle])

  useEffect(() => {
    const at: LngLat = [tracking.position.longitude, tracking.position.latitude]
    trainMarker.current?.setLngLat(at)
    if (follow) map.current?.easeTo({ center: at, duration: reduced ? 0 : 600 })
  }, [tracking.position.latitude, tracking.position.longitude, follow, reduced])

  const reset = () => {
    map.current?.fitBounds(boundsFor(tracking), { padding: 72, maxZoom: 11, duration: reduced ? 0 : 400 })
    setFollow(false)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const m = map.current
    if (!m) return
    const step = 70
    const keys: Record<string, () => void> = {
      ArrowUp: () => m.panBy([0, -step], { duration: 0 }),
      ArrowDown: () => m.panBy([0, step], { duration: 0 }),
      ArrowLeft: () => m.panBy([-step, 0], { duration: 0 }),
      ArrowRight: () => m.panBy([step, 0], { duration: 0 }),
      '+': () => m.zoomIn({ duration: reduced ? 0 : 200 }),
      '=': () => m.zoomIn({ duration: reduced ? 0 : 200 }),
      '-': () => m.zoomOut({ duration: reduced ? 0 : 200 }),
      Home: reset,
    }
    const action = keys[event.key]
    if (!action) return
    event.preventDefault()
    action()
  }

  if (failed) {
    return (
      <p role="status" className="card text-muted">
        The map could not be drawn on this device. The same information is listed above as text.
      </p>
    )
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Map layer">
          <button type="button" className={`btn btn-sm ${baseStyle === 'street' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={baseStyle === 'street'} onClick={() => setBaseStyle('street')}>
            Street map
          </button>
          <button type="button" className={`btn btn-sm ${baseStyle === 'satellite' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={baseStyle === 'satellite'} onClick={() => setBaseStyle('satellite')}>
            Satellite
          </button>
          <button type="button" className={`btn btn-sm ${baseStyle === 'minimal' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={baseStyle === 'minimal'} onClick={() => setBaseStyle('minimal')}>
            Minimal
          </button>
        </div>
        <span className="text-xs text-muted">
          {baseStyle === 'street' ? '© OpenStreetMap' : baseStyle === 'satellite' ? 'Imagery © Esri' : 'Offline vector view'}
        </span>
      </div>

      <div
        ref={box}
        tabIndex={0}
        onKeyDown={onKeyDown}
        aria-label="Route map. Use the arrow keys to move and plus and minus to zoom. The same information is listed below as text."
        role="application"
        className="h-[420px] w-full overflow-hidden rounded-3xl border border-line shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-page"
      />
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Map controls">
        <button type="button" className="btn btn-secondary" onClick={() => map.current?.zoomIn({ duration: reduced ? 0 : 300 })}>Zoom in</button>
        <button type="button" className="btn btn-secondary" onClick={() => map.current?.zoomOut({ duration: reduced ? 0 : 300 })}>Zoom out</button>
        <button type="button" className="btn btn-secondary" aria-pressed={follow} onClick={() => setFollow(!follow)}>Follow the train</button>
        <button type="button" className="btn btn-secondary" onClick={reset}>Show the whole route</button>
      </div>
    </div>
  )
}
