import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

interface Props {
  /** Resolved theme, so the track bed and shadows sit naturally on either surface. */
  light?: boolean
  /** Draws one static frame and skips the animation loop. */
  reduced?: boolean
  /** Called when WebGL cannot be initialised, so the parent can show its static fallback. */
  onUnavailable?: () => void
}

interface Section {
  x: number
  y: number
  w: number
  h: number
  /** Superellipse exponent: lower is squarer, 1 is an ellipse. */
  n: number
}

/**
 * Builds a smooth body shell by lofting rounded cross-sections along the train's
 * length. Changing the section size lets the cab nose taper into a streamlined
 * front without separate seams.
 */
function loftGeometry(sections: Section[], radial = 56): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const ring = radial + 1

  sections.forEach((section, j) => {
    for (let i = 0; i <= radial; i++) {
      const angle = (i / radial) * Math.PI * 2
      const cos = Math.cos(angle)
      const sin = Math.sin(angle)
      const z = Math.sign(cos) * Math.pow(Math.abs(cos), section.n) * section.w
      const y = section.y + Math.sign(sin) * Math.pow(Math.abs(sin), section.n) * section.h
      positions.push(section.x, y, z)
      uvs.push(i / radial, j / (sections.length - 1))
    }
  })

  for (let j = 0; j < sections.length - 1; j++) {
    for (let i = 0; i < radial; i++) {
      const a = j * ring + i
      const b = a + 1
      const c = a + ring
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function roundedRect(width: number, height: number, radius: number): THREE.Shape {
  const x = -width / 2
  const y = -height / 2
  const r = Math.min(radius, width / 2, height / 2)
  const shape = new THREE.Shape()
  shape.moveTo(x + r, y)
  shape.lineTo(x + width - r, y)
  shape.quadraticCurveTo(x + width, y, x + width, y + r)
  shape.lineTo(x + width, y + height - r)
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  shape.lineTo(x + r, y + height)
  shape.quadraticCurveTo(x, y + height, x, y + height - r)
  shape.lineTo(x, y + r)
  shape.quadraticCurveTo(x, y, x + r, y)
  return shape
}

function glowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 62)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.22, 'rgba(190,225,255,0.9)')
    gradient.addColorStop(0.55, 'rgba(86,150,255,0.35)')
    gradient.addColorStop(1, 'rgba(30,91,234,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function numberTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#1747B8'
    ctx.font = '800 82px Manrope, Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, 256, 68)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/**
 * A procedural 3D express train for the landing hero. Everything is built from
 * local geometry and CSS-matched materials, so no model or image is fetched from
 * another site. The component is loaded only when WebGL is available.
 */
export default function HeroTrain3D({ light = true, reduced = false, onUnavailable }: Props) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = host.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      onUnavailable?.()
      return
    }

    let raf = 0
    let disposed = false
    let visible = true
    const startedAt = performance.now()

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.domElement.className = 'block h-full w-full'
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const pmrem = new THREE.PMREMGenerator(renderer)
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04)
    scene.environment = environment.texture
    scene.environmentIntensity = 0.8

    const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 180)
    const target = new THREE.Vector3(-5.2, 1.65, 0)
    const cameraOffset = new THREE.Vector3(19.2, 6.1, 23.4)
    const basePosition = new THREE.Vector3()
    let fitFactor = 1

    // Lighting: warm key for crisp reflections, cool rim for blue bodywork, and a soft sky fill.
    scene.add(new THREE.HemisphereLight(light ? 0xeaf2ff : 0xbcd8ff, light ? 0xa9b8cf : 0x07101f, 1.25))
    const key = new THREE.DirectionalLight(0xffffff, 3.6)
    key.position.set(9, 14, 11)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.camera.left = -18
    key.shadow.camera.right = 18
    key.shadow.camera.top = 12
    key.shadow.camera.bottom = -8
    key.shadow.camera.near = 1
    key.shadow.camera.far = 50
    key.shadow.bias = -0.0007
    scene.add(key)
    const rim = new THREE.DirectionalLight(0x69a8ff, 2.2)
    rim.position.set(-12, 7, -10)
    scene.add(rim)
    const frontFill = new THREE.DirectionalLight(0xfff4e2, 1.2)
    frontFill.position.set(15, 4, 13)
    scene.add(frontFill)

    // Shared materials.
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: light ? 0xf3f7ff : 0xdce8ff,
      metalness: 0.38,
      roughness: 0.24,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.05,
    })
    const blueMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e5bea,
      metalness: 0.45,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.15,
      envMapIntensity: 1.1,
    })
    const cyanMat = new THREE.MeshPhysicalMaterial({
      color: 0x21b8d6,
      metalness: 0.4,
      roughness: 0.28,
      clearcoat: 0.7,
    })
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x07162b,
      metalness: 0.55,
      roughness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.55,
    })
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xc7d3e6, metalness: 0.92, roughness: 0.22 })
    const frameMat = new THREE.MeshStandardMaterial({ color: light ? 0x2a3852 : 0x1a2740, metalness: 0.72, roughness: 0.4 })
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0d1626, metalness: 0.55, roughness: 0.5, side: THREE.DoubleSide })
    const roofMat = new THREE.MeshStandardMaterial({ color: light ? 0xdbe4f2 : 0xaebdd6, metalness: 0.64, roughness: 0.34 })
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1d2635, metalness: 0.86, roughness: 0.34 })
    const railMat = new THREE.MeshStandardMaterial({ color: light ? 0x8799b6 : 0x8fa0bb, metalness: 0.95, roughness: 0.24 })
    const sleeperMat = new THREE.MeshStandardMaterial({ color: light ? 0x74849e : 0x33435c, roughness: 0.92 })
    const ballastMat = new THREE.MeshStandardMaterial({ color: light ? 0xb7c4d8 : 0x17243a, roughness: 1 })
    const glowingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xbfe0ff,
      emissiveIntensity: 3.6,
      roughness: 0.2,
    })
    const redLampMat = new THREE.MeshStandardMaterial({
      color: 0x8f1525,
      emissive: 0xff3b55,
      emissiveIntensity: 1.4,
      roughness: 0.3,
    })

    const train = new THREE.Group()
    scene.add(train)
    const wheelSets: THREE.Group[] = []
    const ownedTextures: THREE.Texture[] = []

    const addSideShape = (
      parent: THREE.Group,
      shape: THREE.Shape,
      material: THREE.Material,
      side: 1 | -1,
      x: number,
      y: number,
      z: number,
      depth = 0.018,
    ) => {
      const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 })
      const mesh = new THREE.Mesh(geometry, material)
      mesh.position.set(x, y, side * z)
      if (side < 0) mesh.rotation.y = Math.PI
      mesh.castShadow = false
      parent.add(mesh)
      return mesh
    }

    const addWindow = (
      parent: THREE.Group,
      side: 1 | -1,
      x: number,
      y: number,
      width: number,
      height: number,
    ) => {
      addSideShape(parent, roundedRect(width + 0.085, height + 0.085, 0.14), chromeMat, side, x, y, 1.379, 0.018)
      addSideShape(parent, roundedRect(width, height, 0.105), glassMat, side, x, y, 1.39, 0.018)
    }

    const addWheelset = (parent: THREE.Group, x: number) => {
      const set = new THREE.Group()
      // A loaded wheel rests on the rail head (rail top is at y = 0.1475).
      set.position.set(x, 0.5875, 0)

      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.52, 14), frameMat)
      axle.rotation.x = Math.PI / 2
      set.add(axle)

      for (const side of [-1, 1] as const) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.14, 40), wheelMat)
        wheel.rotation.x = Math.PI / 2
        wheel.position.z = side * 0.76
        wheel.castShadow = true
        set.add(wheel)

        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.028, 8, 36), chromeMat)
        rim.position.z = side * 0.837
        set.add(rim)

        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.035, 24), chromeMat)
        hub.rotation.x = Math.PI / 2
        hub.position.z = side * 0.838
        set.add(hub)

        // Markers on the wheel face make rotation visible as the sleepers move past.
        for (let k = 0; k < 3; k++) {
          const angle = (k / 3) * Math.PI * 2
          const marker = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 0.03), blueMat)
          marker.position.set(Math.cos(angle) * 0.235, Math.sin(angle) * 0.235, side * 0.842)
          marker.rotation.z = angle
          set.add(marker)
        }
      }

      parent.add(set)
      wheelSets.push(set)
    }

    const addBogie = (parent: THREE.Group, x: number) => {
      const bogie = new THREE.Group()
      bogie.position.x = x

      const centre = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.22, 1.48), frameMat)
      centre.position.y = 0.64
      centre.castShadow = true
      bogie.add(centre)

      for (const side of [-1, 1] as const) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.26, 0.15), frameMat)
        beam.position.set(0, 0.58, side * 0.9)
        beam.castShadow = true
        bogie.add(beam)

        const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 12), chromeMat)
        spring.position.set(0, 0.82, side * 0.9)
        bogie.add(spring)
      }

      parent.add(bogie)
      addWheelset(parent, x - 0.82)
      addWheelset(parent, x + 0.82)
    }

    const addRoofUnit = (parent: THREE.Group, x: number, width = 1.55, length = 1.85) => {
      const unit = new THREE.Mesh(new THREE.BoxGeometry(length, 0.24, width), roofMat)
      unit.position.set(x, 3.37, 0)
      unit.castShadow = true
      parent.add(unit)

      for (const side of [-1, 1] as const) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(length * 0.66, 0.08, 0.12), darkMat)
        vent.position.set(x, 3.51, side * (width * 0.3))
        parent.add(vent)
      }
    }

    const addStripe = (parent: THREE.Group, length: number, x = 0) => {
      for (const side of [-1, 1] as const) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(length, 0.26, 0.034), blueMat)
        stripe.position.set(x, 1.5, side * 1.378)
        parent.add(stripe)

        const pinstripe = new THREE.Mesh(new THREE.BoxGeometry(length, 0.055, 0.036), cyanMat)
        pinstripe.position.set(x, 1.69, side * 1.379)
        parent.add(pinstripe)
      }
    }

    const addEndCap = (parent: THREE.Group, x: number) => {
      const cap = new THREE.Mesh(new THREE.CircleGeometry(1, 48), darkMat)
      cap.scale.set(1.38, 1.4, 1)
      cap.rotation.y = Math.PI / 2
      cap.position.set(x, 1.9, 0)
      parent.add(cap)
    }

    // Locomotive: streamlined cab at the front, equipment and pantograph on the roof.
    const loco = new THREE.Group()
    const locoSections: Section[] = [
      { x: -3.4, y: 1.9, w: 1.36, h: 1.38, n: 0.58 },
      { x: -3.15, y: 1.9, w: 1.38, h: 1.4, n: 0.58 },
      { x: 2.8, y: 1.9, w: 1.38, h: 1.4, n: 0.58 },
      { x: 3.55, y: 1.88, w: 1.39, h: 1.41, n: 0.68 },
      { x: 4.25, y: 1.84, w: 1.3, h: 1.35, n: 0.82 },
      { x: 4.9, y: 1.8, w: 1.08, h: 1.18, n: 0.95 },
      { x: 5.45, y: 1.75, w: 0.76, h: 0.86, n: 1 },
      { x: 5.82, y: 1.68, w: 0.38, h: 0.44, n: 1 },
      { x: 5.96, y: 1.63, w: 0.06, h: 0.07, n: 1 },
      { x: 5.985, y: 1.63, w: 0.008, h: 0.008, n: 1 },
    ]
    const locoBody = new THREE.Mesh(loftGeometry(locoSections), bodyMat)
    locoBody.castShadow = true
    locoBody.receiveShadow = true
    loco.add(locoBody)
    addEndCap(loco, -3.42)
    addStripe(loco, 6.45, 0.02)

    const locoFrame = new THREE.Mesh(new THREE.BoxGeometry(6.25, 0.34, 2.16), frameMat)
    locoFrame.position.set(0.1, 0.55, 0)
    locoFrame.castShadow = true
    loco.add(locoFrame)

    for (const x of [-2.3, -1.48, -0.66, 0.16]) {
      for (const side of [-1, 1] as const) addWindow(loco, side, x, 2.28, 0.62, 0.62)
    }
    for (const side of [-1, 1] as const) addWindow(loco, side, 3.0, 2.3, 0.66, 0.58)

    addRoofUnit(loco, -1.3, 1.5, 1.8)
    addRoofUnit(loco, 0.9, 1.35, 1.5)

    // Pantograph: a simple diamond frame that stays readable against the stage.
    const pantograph = new THREE.Group()
    pantograph.position.set(-2.55, 3.32, 0)
    const addBar = (a: [number, number, number], b: [number, number, number], radius = 0.032) => {
      const start = new THREE.Vector3(...a)
      const end = new THREE.Vector3(...b)
      const direction = end.clone().sub(start)
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 8), chromeMat)
      bar.position.copy(start).add(end).multiplyScalar(0.5)
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
      pantograph.add(bar)
    }
    addBar([-0.45, 0.02, -0.42], [-0.02, 0.78, 0])
    addBar([0.45, 0.02, -0.42], [-0.02, 0.78, 0])
    addBar([-0.45, 0.02, 0.42], [-0.02, 0.78, 0])
    addBar([0.45, 0.02, 0.42], [-0.02, 0.78, 0])
    addBar([-0.02, 0.78, 0], [0.28, 1.16, 0])
    addBar([-0.28, 1.16, -0.62], [-0.28, 1.16, 0.62], 0.042)
    loco.add(pantograph)

    // Cab windshield and lower nose accent, shaped to sit just proud of the lofted shell.
    const windshieldTrim = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), chromeMat)
    windshieldTrim.scale.set(0.47, 0.47, 0.715)
    windshieldTrim.position.set(5.37, 2.12, 0)
    loco.add(windshieldTrim)
    const windshield = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), glassMat)
    windshield.scale.set(0.46, 0.44, 0.68)
    windshield.position.set(5.38, 2.13, 0)
    loco.add(windshield)

    const noseAccent = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), blueMat)
    noseAccent.scale.set(0.34, 0.24, 0.5)
    noseAccent.position.set(5.48, 1.13, 0)
    loco.add(noseAccent)

    // Headlights, high-level marker lamps and soft additive glows.
    const glowMap = glowTexture()
    ownedTextures.push(glowMap)
    for (const z of [-0.43, 0.43]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.088, 18, 12), glowingMat)
      lamp.position.set(5.61, 1.52, z)
      loco.add(lamp)

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowMap,
          color: 0xcfe4ff,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      glow.position.set(5.68, 1.52, z)
      glow.scale.set(0.95, 0.95, 0.95)
      loco.add(glow)
    }
    const headlight = new THREE.PointLight(0x9cc9ff, 16, 9, 2)
    headlight.position.set(6.5, 1.55, 0)
    loco.add(headlight)
    for (const z of [-0.62, 0.62]) {
      const marker = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), redLampMat)
      marker.position.set(4.9, 1.28, z)
      loco.add(marker)
    }

    // Locomotive number decals.
    for (const side of [-1, 1] as const) {
      const map = numberTexture('RN 001')
      ownedTextures.push(map)
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 0.29),
        new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
      )
      decal.position.set(1.4, 1.95, side * 1.392)
      if (side < 0) decal.rotation.y = Math.PI
      loco.add(decal)
    }

    addBogie(loco, -2.15)
    addBogie(loco, 2.25)
    train.add(loco)

    // Two trailing coaches, built from the same shell to keep the train consistent.
    const coachSections: Section[] = [
      { x: -3.15, y: 1.9, w: 1.34, h: 1.36, n: 0.62 },
      { x: -2.95, y: 1.9, w: 1.38, h: 1.4, n: 0.58 },
      { x: 2.95, y: 1.9, w: 1.38, h: 1.4, n: 0.58 },
      { x: 3.15, y: 1.9, w: 1.34, h: 1.36, n: 0.62 },
    ]
    const coachGeometry = loftGeometry(coachSections)

    const buildCoach = (centerX: number, numbers: [string, string]) => {
      const coach = new THREE.Group()
      coach.position.x = centerX

      const shell = new THREE.Mesh(coachGeometry, bodyMat)
      shell.castShadow = true
      shell.receiveShadow = true
      coach.add(shell)
      addEndCap(coach, -3.17)
      addEndCap(coach, 3.17)
      addStripe(coach, 5.8)

      const underframe = new THREE.Mesh(new THREE.BoxGeometry(5.55, 0.32, 2.12), frameMat)
      underframe.position.y = 0.55
      underframe.castShadow = true
      coach.add(underframe)

      for (const x of [-1.98, -1.23, -0.48, 0.27, 1.02, 1.77]) {
        for (const side of [-1, 1] as const) addWindow(coach, side, x, 2.28, 0.58, 0.64)
      }
      for (const side of [-1, 1] as const) {
        for (const x of [-2.5, 2.5]) {
          const seam = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.92, 0.022), frameMat)
          seam.position.set(x, 1.85, side * 1.384)
          coach.add(seam)
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.04), chromeMat)
          handle.position.set(x + (x < 0 ? 0.22 : -0.22), 1.78, side * 1.394)
          coach.add(handle)
        }
      }

      addRoofUnit(coach, -1.35, 1.45, 1.7)
      addRoofUnit(coach, 1.35, 1.45, 1.7)
      addBogie(coach, -2.08)
      addBogie(coach, 2.08)

      for (const side of [-1, 1] as const) {
        const map = numberTexture(numbers[side < 0 ? 0 : 1])
        ownedTextures.push(map)
        const decal = new THREE.Mesh(
          new THREE.PlaneGeometry(0.95, 0.24),
          new THREE.MeshBasicMaterial({
            map,
            transparent: true,
            depthWrite: false,
            toneMapped: false,
          }),
        )
        decal.position.set(0, 1.95, side * 1.392)
        if (side < 0) decal.rotation.y = Math.PI
        coach.add(decal)
      }

      train.add(coach)
    }

    buildCoach(-6.82, ['RN 002', 'RN 002'])
    buildCoach(-13.3, ['RN 003', 'RN 003'])

    // Couplers and gangway bellows between the cars.
    for (const x of [-3.57, -10.06]) {
      const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.7), frameMat)
      coupler.position.set(x, 0.95, 0)
      scene.add(coupler)
      const gangway = new THREE.Mesh(new THREE.BoxGeometry(0.44, 2.05, 1.55), darkMat)
      gangway.position.set(x, 1.9, 0)
      scene.add(gangway)
    }

    // Track bed, moving sleepers and steel rails.
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(48, 0.18, 3.9), ballastMat)
    ballast.position.set(-4, -0.09, 0)
    ballast.receiveShadow = true
    scene.add(ballast)

    const shadowFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 26),
      new THREE.ShadowMaterial({ opacity: light ? 0.2 : 0.42 }),
    )
    shadowFloor.rotation.x = -Math.PI / 2
    shadowFloor.position.y = -0.005
    shadowFloor.receiveShadow = true
    scene.add(shadowFloor)

    const sleeperSpacing = 1.02
    const sleeperCount = 42
    const sleeperMinX = -26
    const sleeperSpan = sleeperSpacing * sleeperCount
    const sleeperGeometry = new THREE.BoxGeometry(0.3, 0.11, 2.62)
    const sleepers: THREE.Mesh[] = []
    for (let i = 0; i < sleeperCount; i++) {
      const sleeper = new THREE.Mesh(sleeperGeometry, sleeperMat)
      sleeper.position.set(sleeperMinX + i * sleeperSpacing, 0.025, 0)
      sleeper.receiveShadow = true
      scene.add(sleeper)
      sleepers.push(sleeper)
    }

    for (const z of [-0.76, 0.76]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(52, 0.085, 0.12), railMat)
      rail.position.set(-4, 0.105, z)
      rail.castShadow = true
      scene.add(rail)
    }
    const centreRail = new THREE.Mesh(new THREE.BoxGeometry(48, 0.012, 0.035), cyanMat)
    centreRail.position.set(-4, 0.017, 0)
    scene.add(centreRail)

    const pointer = { x: 0, y: 0 }
    const onPointerMove = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      pointer.x = THREE.MathUtils.clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1)
      pointer.y = THREE.MathUtils.clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1)
    }
    const onPointerLeave = () => { pointer.x = 0; pointer.y = 0 }
    container.addEventListener('pointermove', onPointerMove)
    container.addEventListener('pointerleave', onPointerLeave)

    const placeCamera = (time = 0) => {
      basePosition.copy(target).addScaledVector(cameraOffset, fitFactor)
      if (reduced) {
        camera.position.copy(basePosition)
      } else {
        const drift = Math.sin(time * 0.32) * 0.16
        camera.position.set(
          basePosition.x + pointer.x * 0.95,
          basePosition.y - pointer.y * 0.42 + drift,
          basePosition.z - pointer.x * 0.55,
        )
      }
      camera.lookAt(target)
    }

    const draw = (time: number) => {
      if (disposed) return
      const seconds = time / 1000
      const travel = reduced ? 0 : ((seconds * 2.35) % sleeperSpan)
      sleepers.forEach((sleeper, index) => {
        let x = sleeperMinX + index * sleeperSpacing - travel
        if (x < sleeperMinX) x += sleeperSpan
        sleeper.position.x = x
      })
      if (!reduced) {
        const spin = (seconds * 2.35) / 0.44
        for (const set of wheelSets) set.rotation.z = -spin
        train.position.y = Math.sin(seconds * 2.6) * 0.012
        placeCamera(seconds)
      }
      renderer.render(scene, camera)
    }

    const updateSize = () => {
      if (disposed) return
      const width = Math.max(container.clientWidth, 1)
      const height = Math.max(container.clientHeight, 1)
      const aspect = width / height
      renderer.setSize(width, height, false)
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      fitFactor = Math.max(1, 1.12 / aspect)
      placeCamera((performance.now() - startedAt) / 1000)
      draw(performance.now())
    }

    updateSize()

    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null
    resizeObserver?.observe(container)
    window.addEventListener('resize', updateSize)

    const visibilityObserver = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting }, { threshold: 0.01 })
      : null
    visibilityObserver?.observe(container)

    const onContextLost = (event: Event) => {
      event.preventDefault()
      cancelAnimationFrame(raf)
      onUnavailable?.()
    }
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)

    if (!reduced) {
      const tick = (time: number) => {
        if (disposed) return
        if (visible && !document.hidden) draw(time)
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      resizeObserver?.disconnect()
      visibilityObserver?.disconnect()
      window.removeEventListener('resize', updateSize)
      container.removeEventListener('pointermove', onPointerMove)
      container.removeEventListener('pointerleave', onPointerLeave)
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost)
      const geometries = new Set<THREE.BufferGeometry>()
      const materials = new Set<THREE.Material>()
      scene.traverse((object) => {
        const candidate = object as THREE.Mesh
        if (candidate.geometry) geometries.add(candidate.geometry)
        const material = candidate.material
        if (Array.isArray(material)) material.forEach((m) => materials.add(m))
        else if (material) materials.add(material)
      })
      geometries.forEach((g) => g.dispose())
      materials.forEach((m) => m.dispose())
      ownedTextures.forEach((t) => t.dispose())
      environment.dispose()
      pmrem.dispose()
      renderer.dispose()
      if (renderer.domElement.parentElement === container) container.removeChild(renderer.domElement)
    }
    // The scene is built once per theme; pointer movement and position updates happen inside the loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [light, reduced])

  return <div ref={host} className="h-full w-full" aria-hidden="true" />
}
