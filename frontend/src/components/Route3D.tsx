import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Tracking } from '../types/api'

const TILE_SIZE = 256

/** Web Mercator projection helpers to stitch real satellite tiles onto the 3D ground plane. */
function lonToTileX(lon: number, zoom: number) {
  return ((lon + 180) / 360) * Math.pow(2, zoom)
}
function latToTileY(lat: number, zoom: number) {
  const rad = (lat * Math.PI) / 180
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * Math.pow(2, zoom)
}
function tileXToLon(x: number, zoom: number) {
  return (x / Math.pow(2, zoom)) * 360 - 180
}
function tileYToLat(y: number, zoom: number) {
  const n = Math.PI - (2 * Math.PI * y) / Math.pow(2, zoom)
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
}

function makeLabelSprite(text: string, accent: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const font = '600 28px Inter, system-ui, sans-serif'
  ctx.font = font
  const padX = 22
  const w = Math.ceil(ctx.measureText(text).width) + padX * 2
  const h = 50
  canvas.width = w
  canvas.height = h

  ctx.fillStyle = accent ? 'rgba(14, 116, 144, 0.94)' : 'rgba(9, 17, 32, 0.86)'
  ctx.strokeStyle = accent ? '#38D6E6' : 'rgba(255,255,255,0.4)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.roundRect(2, 2, w - 4, h - 4, 14)
  ctx.fill()
  ctx.stroke()

  ctx.font = font
  ctx.fillStyle = '#F8FAFC'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, w / 2, h / 2 + 1)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
  const sprite = new THREE.Sprite(mat)
  sprite.userData = { aspect: w / h }
  return sprite
}

/** Build a sleek multi-car electric train (locomotive + 2 passenger coaches). */
function buildTrainModel(scale: number): THREE.Group {
  const group = new THREE.Group()
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x1e5bea, metalness: 0.35, roughness: 0.35 })
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x38d6e6, metalness: 0.2, roughness: 0.3, emissive: 0x0e7490, emissiveIntensity: 0.25 })
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.4 })
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.15 })
  const bogieMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a })

  const carLen = scale * 0.052
  const carH = scale * 0.022
  const carW = scale * 0.02
  const gap = scale * 0.008

  const addCar = (offsetX: number, isLoco: boolean) => {
    const car = new THREE.Group()
    car.position.x = offsetX

    const bogie = new THREE.Mesh(new THREE.BoxGeometry(carLen * 0.9, carH * 0.28, carW * 0.82), bogieMat)
    bogie.position.y = carH * 0.14
    car.add(bogie)

    const body = new THREE.Mesh(new THREE.BoxGeometry(carLen, carH * 0.72, carW), blueMat)
    body.position.y = carH * 0.62
    car.add(body)

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(carLen * 1.01, carH * 0.14, carW * 1.02), stripeMat)
    stripe.position.y = carH * 0.56
    car.add(stripe)

    const roof = new THREE.Mesh(new THREE.BoxGeometry(carLen * 0.98, carH * 0.12, carW * 0.92), roofMat)
    roof.position.y = carH * 1.02
    car.add(roof)

    const windows = new THREE.Mesh(new THREE.BoxGeometry(carLen * 0.78, carH * 0.22, carW * 1.03), glassMat)
    windows.position.y = carH * 0.78
    car.add(windows)

    if (isLoco) {
      const nose = new THREE.Mesh(new THREE.BoxGeometry(carLen * 0.28, carH * 0.52, carW * 0.94), roofMat)
      nose.position.set(carLen * 0.54, carH * 0.5, 0)
      nose.rotation.z = -0.35
      car.add(nose)

      const lamp = new THREE.Mesh(new THREE.BoxGeometry(carLen * 0.05, carH * 0.14, carW * 0.5), lightMat)
      lamp.position.set(carLen * 0.66, carH * 0.42, 0)
      car.add(lamp)

      // Roof pantograph frame
      const panto = new THREE.Mesh(new THREE.BoxGeometry(carLen * 0.18, carH * 0.28, carW * 0.52), bogieMat)
      panto.position.set(-carLen * 0.15, carH * 1.18, 0)
      car.add(panto)
    }
    group.add(car)
  }

  addCar(0, true)
  addCar(-(carLen + gap), false)
  addCar(-(carLen + gap) * 2, false)
  return group
}

/**
 * Interactive 3D railway view with real Esri World Imagery satellite ground tiles,
 * elevated track bed, dual rails, 3D station platforms, floating labels, and a multi-car
 * electric train synchronized with the live tracking state.
 */
export default function Route3D({ tracking }: { tracking: Tracking }) {
  const box = useRef<HTMLDivElement>(null)
  const api = useRef<{
    render: () => void
    controls: OrbitControls
    camera: THREE.PerspectiveCamera
    place: (lat: number, lon: number) => void
  } | null>(null)
  const [follow, setFollow] = useState(false)
  const [satellite, setSatellite] = useState(true)
  const [tileStatus, setTileStatus] = useState<'loading' | 'ready' | 'fallback'>('loading')
  const followRef = useRef(false)
  followRef.current = follow

  useEffect(() => {
    const el = box.current
    if (!el || tracking.stops.length === 0) return

    let disposed = false
    const lats = tracking.stops.map((s) => s.latitude)
    const lons = tracking.stops.map((s) => s.longitude)
    const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2
    const lon0 = (Math.min(...lons) + Math.max(...lons)) / 2
    const k = 42
    const cosLat = Math.cos((lat0 * Math.PI) / 180)
    const project = (lat: number, lon: number) =>
      new THREE.Vector3((lon - lon0) * cosLat * k, 0, -(lat - lat0) * k)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x0b1526)
    const w = el.clientWidth || 640
    const h = 440
    const camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 4000)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(w, h)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    el.appendChild(renderer.domElement)

    // Lighting for realistic 3D depth
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.35)
    scene.add(hemi)
    const sun = new THREE.DirectionalLight(0xffffff, 1.5)
    sun.position.set(120, 220, 140)
    scene.add(sun)

    const points = tracking.stops.map((s) => project(s.latitude, s.longitude))
    const box3 = new THREE.Box3().setFromPoints(points)
    const center = box3.getCenter(new THREE.Vector3())
    const size = box3.getSize(new THREE.Vector3())
    const span = Math.max(size.x, size.z, 12)

    scene.fog = new THREE.FogExp2(0x0b1526, 0.0028 / Math.max(span / 120, 0.6))

    // Base grid (visible immediately & stays as fallback when offline or satellite disabled)
    const grid = new THREE.GridHelper(span * 2.6, 28, 0x334155, 0x1e293b)
    grid.position.set(center.x, -0.08, center.z)
    scene.add(grid)

    const render = () => renderer.render(scene, camera)

    // Fetch matching Web Mercator satellite tiles and stitch onto a 3D ground plane
    let satTex: THREE.CanvasTexture | null = null
    if (satellite) {
      setTileStatus('loading')
      const minLat = Math.min(...lats)
      const maxLat = Math.max(...lats)
      const minLon = Math.min(...lons)
      const maxLon = Math.max(...lons)
      const padLat = Math.max((maxLat - minLat) * 0.4, 0.35)
      const padLon = Math.max((maxLon - minLon) * 0.4, 0.35)

      let zoom = 8
      for (let z = 11; z >= 5; z--) {
        const xSpan = Math.floor(lonToTileX(maxLon + padLon, z)) - Math.floor(lonToTileX(minLon - padLon, z)) + 1
        const ySpan = Math.floor(latToTileY(minLat - padLat, z)) - Math.floor(latToTileY(maxLat + padLat, z)) + 1
        if (xSpan <= 4 && ySpan <= 4) { zoom = z; break }
      }

      const x0 = Math.floor(lonToTileX(minLon - padLon, zoom))
      const x1 = Math.floor(lonToTileX(maxLon + padLon, zoom))
      const y0 = Math.floor(latToTileY(maxLat + padLat, zoom))
      const y1 = Math.floor(latToTileY(minLat - padLat, zoom))
      const cols = Math.max(1, x1 - x0 + 1)
      const rows = Math.max(1, y1 - y0 + 1)

      const canvas = document.createElement('canvas')
      canvas.width = cols * TILE_SIZE
      canvas.height = rows * TILE_SIZE
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#0f1c2e'
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      let loaded = 0
      const total = cols * rows
      let failedCount = 0

      for (let tx = x0; tx <= x1; tx++) {
        for (let ty = y0; ty <= y1; ty++) {
          const img = new Image()
          img.crossOrigin = 'anonymous'
          const drawX = (tx - x0) * TILE_SIZE
          const drawY = (ty - y0) * TILE_SIZE
          img.onload = () => {
            if (disposed) return
            ctx.drawImage(img, drawX, drawY, TILE_SIZE, TILE_SIZE)
            loaded++
            if (satTex) satTex.needsUpdate = true
            else if (loaded === 1) {
              const north = tileYToLat(y0, zoom)
              const south = tileYToLat(y1 + 1, zoom)
              const west = tileXToLon(x0, zoom)
              const east = tileXToLon(x1 + 1, zoom)
              const nw = project(north, west)
              const se = project(south, east)
              const planeW = Math.abs(se.x - nw.x)
              const planeD = Math.abs(se.z - nw.z)

              satTex = new THREE.CanvasTexture(canvas)
              satTex.colorSpace = THREE.SRGBColorSpace
              satTex.anisotropy = 4
              const ground = new THREE.Mesh(
                new THREE.PlaneGeometry(planeW, planeD),
                new THREE.MeshStandardMaterial({ map: satTex, roughness: 0.95, metalness: 0.0 })
              )
              ground.rotation.x = -Math.PI / 2
              ground.position.set((nw.x + se.x) / 2, -0.02, (nw.z + se.z) / 2)
              scene.add(ground)
              grid.visible = false
              setTileStatus('ready')
            }
            if (loaded + failedCount === total) render()
            else render()
          }
          img.onerror = () => {
            if (disposed) return
            failedCount++
            if (failedCount === total) setTileStatus('fallback')
          }
          img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${tx}`
        }
      }
    } else {
      setTileStatus('fallback')
    }

    // Elevated railway track bed + dual glowing route line
    if (points.length >= 2) {
      const curve = new THREE.CatmullRomCurve3(points.map((p) => p.clone().setY(span * 0.005)))
      const bed = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 120, span * 0.008, 8, false),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
      )
      scene.add(bed)

      const rail = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 120, span * 0.0038, 8, false),
        new THREE.MeshStandardMaterial({ color: 0x38d6e6, emissive: 0x0e7490, emissiveIntensity: 0.55, metalness: 0.4, roughness: 0.25 })
      )
      rail.position.y = span * 0.005
      scene.add(rail)
    }

    // 3D station platforms + status beacons + floating name sprites
    const platMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.3, roughness: 0.4 })
    points.forEach((p, idx) => {
      const s = tracking.stops[idx]
      const isCurrent = s.state === 'CURRENT'
      const isPassed = s.state === 'PASSED'

      const st = new THREE.Group()
      st.position.copy(p)

      const platform = new THREE.Mesh(new THREE.BoxGeometry(span * 0.036, span * 0.012, span * 0.022), platMat)
      platform.position.y = span * 0.006
      st.add(platform)

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(span * 0.028, span * 0.004, span * 0.018), canopyMat)
      canopy.position.y = span * 0.024
      st.add(canopy)

      const beaconColor = isCurrent ? 0x38d6e6 : isPassed ? 0x5b9cff : 0xf8fafc
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(span * (isCurrent ? 0.014 : 0.01), 16, 16),
        new THREE.MeshBasicMaterial({ color: beaconColor })
      )
      beacon.position.y = span * 0.038
      st.add(beacon)

      const sprite = makeLabelSprite(s.name, isCurrent)
      const labelH = span * 0.055
      sprite.scale.set(labelH * (sprite.userData.aspect || 3), labelH, 1)
      sprite.position.set(0, span * 0.085, 0)
      st.add(sprite)

      scene.add(st)
    })

    const train = buildTrainModel(span)
    scene.add(train)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = false
    controls.maxPolarAngle = Math.PI * 0.48
    controls.addEventListener('change', render)

    const home = () => {
      controls.target.copy(center)
      camera.position.set(center.x + span * 0.42, span * 0.72, center.z + span * 0.88)
      controls.update()
      render()
    }

    const place = (lat: number, lon: number) => {
      const p = project(lat, lon)
      p.y = span * 0.012
      train.position.copy(p)
      const idx = Math.max(0, tracking.stops.findIndex((s) => s.state !== 'PASSED') - 1)
      const a = points[idx]
      const b = points[Math.min(idx + 1, points.length - 1)]
      train.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
      if (followRef.current) {
        const delta = p.clone().sub(controls.target)
        controls.target.add(delta)
        camera.position.add(delta)
        controls.update()
      }
      render()
    }

    api.current = { render, controls, camera, place }
    home()
    place(tracking.position.latitude, tracking.position.longitude)
    ;(el as HTMLDivElement & { __home?: () => void }).__home = home

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          const nw = el.clientWidth || 640
          camera.aspect = nw / h
          camera.updateProjectionMatrix()
          renderer.setSize(nw, h)
          render()
        })
      : null
    resizeObserver?.observe(el)

    return () => {
      disposed = true
      resizeObserver?.disconnect()
      controls.dispose()
      renderer.dispose()
      if (satTex) satTex.dispose()
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Line) o.geometry.dispose()
      })
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement)
      api.current = null
    }
    // Rebuilt when train or satellite toggle changes; live updates call place().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracking.trainId, satellite])

  useEffect(() => {
    api.current?.place(tracking.position.latitude, tracking.position.longitude)
  }, [tracking.position.latitude, tracking.position.longitude, follow, tracking.stops])

  const zoom = (factor: number) => {
    const a = api.current
    if (!a) return
    const offset = a.camera.position.clone().sub(a.controls.target).multiplyScalar(factor)
    a.camera.position.copy(a.controls.target).add(offset)
    a.controls.update()
    a.render()
  }
  const rotate = (angle: number) => {
    const a = api.current
    if (!a) return
    const offset = a.camera.position.clone().sub(a.controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), angle)
    a.camera.position.copy(a.controls.target).add(offset)
    a.controls.update()
    a.render()
  }
  const reset = () => {
    ;(box.current as (HTMLDivElement & { __home?: () => void }) | null)?.__home?.()
    setFollow(false)
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="3D ground layer">
          <button type="button" className={`btn btn-sm ${satellite ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={satellite} onClick={() => setSatellite(true)}>
            Satellite imagery
          </button>
          <button type="button" className={`btn btn-sm ${!satellite ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={!satellite} onClick={() => setSatellite(false)}>
            Grid terrain
          </button>
        </div>
        <span className="text-xs text-muted">
          {satellite
            ? tileStatus === 'loading'
              ? 'Loading satellite tiles…'
              : tileStatus === 'ready'
                ? 'Imagery © Esri'
                : 'Offline grid fallback'
            : 'Grid terrain'}
        </span>
      </div>

      <div
        ref={box}
        role="img"
        aria-label="3D view of the route and the train over satellite imagery. The same information is listed below as text."
        className="h-[440px] w-full overflow-hidden rounded-3xl border border-line shadow-soft"
      />
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="3D view controls">
        <button type="button" className="btn btn-secondary" onClick={() => zoom(0.8)}>Zoom in</button>
        <button type="button" className="btn btn-secondary" onClick={() => zoom(1.25)}>Zoom out</button>
        <button type="button" className="btn btn-secondary" onClick={() => rotate(-0.4)}>Rotate left</button>
        <button type="button" className="btn btn-secondary" onClick={() => rotate(0.4)}>Rotate right</button>
        <button type="button" className="btn btn-secondary" aria-pressed={follow} onClick={() => setFollow(!follow)}>Follow the train</button>
        <button type="button" className="btn btn-secondary" onClick={reset}>Reset the camera</button>
      </div>
    </div>
  )
}
