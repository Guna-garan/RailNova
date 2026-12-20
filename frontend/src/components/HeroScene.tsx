import { Suspense, lazy, useMemo, useState } from 'react'
import { useAccessibility } from '../store/accessibility'
import { webglAvailable } from '../hooks/useWebGL'
import { CheckIcon, MapPinIcon, ShieldIcon } from './Icons'
import { Spotlight } from './Spotlight'

const HeroTrain3D = lazy(() => import('./HeroTrain3D'))

/** Calm CSS fallback shown before the 3D chunk arrives or when WebGL is unavailable. */
function StaticTrainFallback() {
  return (
    <div className="absolute inset-x-0 bottom-0 top-20 overflow-hidden">
      <div className="hero-floor" />
      <div className="rail rail-left" />
      <div className="rail rail-right" />

      <div className="absolute bottom-[24%] left-1/2 w-[76%] -translate-x-1/2 [transform:perspective(700px)_rotateY(-14deg)_rotateX(5deg)]">
        <div className="train-body relative h-[104px] rounded-[18px] sm:h-[124px]">
          <div className="absolute inset-x-3 top-3 flex h-7 items-center gap-1.5 rounded-md bg-black/25 px-2 sm:h-9">
            {Array.from({ length: 9 }, (_, i) => <span key={i} className="train-window h-full flex-1 rounded-sm opacity-90" />)}
          </div>
          <div className="absolute inset-x-3 bottom-3 flex items-end justify-between">
            <span className="h-2 w-10 rounded-full bg-white/20" />
            <span className="h-2 w-14 rounded-full bg-white/20" />
            <span className="h-2 w-10 rounded-full bg-white/20" />
          </div>
          <span className="train-headlight absolute -right-1 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full" />
        </div>
        <div className="mx-auto mt-2 h-3 w-[94%] rounded-full bg-black/50 blur-md" />
      </div>

      <div className="absolute bottom-[18%] left-[18%] h-1.5 w-16 rounded-full tick-brand" />
      <div className="absolute bottom-[14%] right-[22%] h-1 w-24 rounded-full bg-white/10" />
      <div className="absolute bottom-[34%] left-[8%] h-1 w-10 rounded-full bg-white/15" />
    </div>
  )
}

/**
 * Decorative rail corridor for the hero. A procedural Three.js train is loaded only when
 * WebGL is available, and a static CSS illustration is used everywhere else. Purely visual:
 * the same information is written in the hero copy and the live board, and the whole scene
 * honours reduced-motion. No model or image is fetched from another site.
 */
export function HeroScene({ running = 0 }: { running?: number }) {
  const light = useAccessibility((s) => s.theme) === 'light'
  const reducedPref = useAccessibility((s) => s.prefs.reducedMotion)
  const systemReduced = useMemo(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )
  const canRender3D = useMemo(() => webglAvailable(), [])
  const [failed, setFailed] = useState(false)
  const show3D = canRender3D && !failed

  return (
    <div
      className="hero-stage hero-3d-stage relative isolate min-h-[420px] overflow-hidden rounded-[2rem] border border-line sm:min-h-[480px]"
      aria-hidden="true"
    >
      <div className="panel-grid pointer-events-none absolute inset-0 opacity-60" />
      <Spotlight size={220} springOptions={{ bounce: 0.3, duration: 0.12 }} className="spotlight-brand" />

      {show3D ? (
        <div className="absolute inset-0">
          <Suspense fallback={<StaticTrainFallback />}>
            <HeroTrain3D light={light} reduced={reducedPref || systemReduced} onUnavailable={() => setFailed(true)} />
          </Suspense>
        </div>
      ) : (
        <StaticTrainFallback />
      )}

      {/* Header of the stage, like a control-room panel. */}
      <div className="pointer-events-none absolute inset-x-5 top-5 z-20 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 rounded-full border border-line glass-panel px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted backdrop-blur">
          <span className="live-dot" /> Network live
        </span>
        <span className="rounded-full border border-line glass-panel px-3 py-1.5 text-[11px] font-semibold text-muted backdrop-blur tnum">
          {running > 0 ? `${running} running` : 'Signal clear'}
        </span>
      </div>

      {/* Floating information chips. Hidden on small screens so the train stays centre stage. */}
      <div className="float-slow pointer-events-none absolute left-5 top-24 z-20 hidden w-[190px] rounded-2xl border border-line glass-panel p-3.5 backdrop-blur-md sm:block">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">Chennai → Madurai</p>
        <p className="mt-1 font-display text-xl font-extrabold tnum">06:10</p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-ok"><CheckIcon /> On time · Platform 4</p>
      </div>

      <div className="float-slower pointer-events-none absolute bottom-24 right-5 z-20 hidden w-[210px] rounded-2xl border border-line glass-panel p-3.5 backdrop-blur-md sm:block">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">Next station</p>
        <p className="mt-1 flex items-center gap-1.5 font-semibold"><MapPinIcon /> Tiruchirappalli</p>
        <div className="route-line glow mt-2.5"><span style={{ width: '64%' }} /></div>
        <p className="mt-1.5 text-xs text-muted tnum">Arrives 10:50 · 64% complete</p>
      </div>

      <div className="pointer-events-none absolute inset-x-5 bottom-5 z-20 flex items-center justify-between gap-3 rounded-2xl border border-line glass-panel px-4 py-3 backdrop-blur-md">
        <p className="text-xs text-muted">2D map · 3D route · every station time</p>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted"><ShieldIcon /> Sandbox</span>
      </div>
    </div>
  )
}
