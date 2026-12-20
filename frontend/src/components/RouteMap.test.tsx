import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultPrefs, useAccessibility } from '../store/accessibility'
import { trackingBody } from '../test/mockApi'

const mocks = vi.hoisted(() => ({
  fail: false,
  handlers: {} as Record<string, () => void>,
  mapOptions: undefined as Record<string, unknown> | undefined,
  setWorkerUrl: vi.fn(),
  map: {
    on: vi.fn((event: string, cb: () => void) => { mocks.handlers[event] = cb }),
    addSource: vi.fn(),
    addLayer: vi.fn(),
    getSource: vi.fn(() => false),
    fitBounds: vi.fn(),
    panBy: vi.fn(),
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    easeTo: vi.fn(),
    resize: vi.fn(),
    remove: vi.fn(),
  },
  marker: {
    setLngLat: vi.fn(),
    addTo: vi.fn(),
  },
}))

vi.mock('maplibre-gl', () => {
  mocks.marker.setLngLat.mockImplementation(() => mocks.marker)
  mocks.marker.addTo.mockImplementation(() => mocks.marker)
  function FakeMap(options: Record<string, unknown>) {
    if (mocks.fail) throw new Error('WebGL unavailable')
    mocks.mapOptions = options
    return mocks.map
  }
  function FakeMarker() {
    return mocks.marker
  }
  return { Map: FakeMap, Marker: FakeMarker, setWorkerUrl: mocks.setWorkerUrl }
})

import type { Tracking } from '../types/api'

import RouteMap from './RouteMap'

beforeEach(() => {
  mocks.fail = false
  mocks.handlers = {}
  mocks.mapOptions = undefined
  for (const fn of Object.values(mocks.map)) fn.mockClear()
  mocks.map.getSource.mockReturnValue(false)
  mocks.marker.setLngLat.mockClear()
  mocks.marker.addTo.mockClear()
  // setWorkerUrl is called once when the module loads, so its history is kept.
  useAccessibility.setState({ prefs: defaultPrefs, theme: 'light' })
})

const tracking = () => trackingBody() as unknown as Tracking

describe('RouteMap', () => {
  it('points MapLibre at the bundled worker, draws the route and supports keyboard controls', async () => {
    render(<RouteMap tracking={tracking()} />)
    expect(mocks.setWorkerUrl).toHaveBeenCalledWith(expect.stringContaining('maplibre-gl-worker'))
    expect(mocks.map.fitBounds).toHaveBeenCalled()

    mocks.handlers.load?.()
    expect(mocks.map.addSource).toHaveBeenCalledWith('route', expect.objectContaining({ type: 'geojson' }))
    expect(mocks.map.addLayer).toHaveBeenCalledWith(expect.objectContaining({ id: 'route-line' }))
    expect(mocks.marker.addTo).toHaveBeenCalledTimes(5) // four stations and the train

    const mapBox = screen.getByRole('application')
    fireEvent.keyDown(mapBox, { key: 'ArrowRight' })
    expect(mocks.map.panBy).toHaveBeenCalledWith([70, 0], { duration: 0 })
    fireEvent.keyDown(mapBox, { key: 'ArrowDown' })
    expect(mocks.map.panBy).toHaveBeenCalledWith([0, 70], { duration: 0 })
    fireEvent.keyDown(mapBox, { key: '+' })
    expect(mocks.map.zoomIn).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Show the whole route' }))
    expect(mocks.map.fitBounds.mock.calls.length).toBeGreaterThan(2)
  })

  it('loads OpenFreeMap street styles instead of the blocked OSM tile server', () => {
    render(<RouteMap tracking={tracking()} />)
    expect(mocks.mapOptions?.style).toBe('https://tiles.openfreemap.org/styles/liberty')
    expect(mocks.mapOptions?.style).not.toContain('openstreetmap.org')
    expect(screen.getByText('© OpenStreetMap · OpenMapTiles · OpenFreeMap')).toBeInTheDocument()
  })

  it('uses the dark OpenFreeMap style for the street map in dark mode', () => {
    useAccessibility.setState({ theme: 'dark' })
    render(<RouteMap tracking={tracking()} />)
    expect(mocks.mapOptions?.style).toBe('https://tiles.openfreemap.org/styles/dark')
  })

  it('shows a plain message when the map cannot start', () => {
    mocks.fail = true
    render(<RouteMap tracking={tracking()} />)
    expect(screen.getByRole('status')).toHaveTextContent('The map could not be drawn on this device.')
  })
})
