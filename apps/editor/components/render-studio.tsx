'use client'

import { useEditor } from '@pascal-app/editor'
import { Camera, Download, Loader2, RotateCcw, X } from 'lucide-react'
import { initUNetFromURL } from 'oidn-webgpu'
import { useCallback, useEffect, useRef, useState } from 'react'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import {
  ACESFilmicToneMapping,
  AgXToneMapping,
  Box3,
  Color,
  DirectionalLight,
  EquirectangularReflectionMapping,
  NeutralToneMapping,
  PerspectiveCamera,
  Scene,
  type Texture,
  Vector3,
  WebGPURenderer,
} from 'three/webgpu'
import { OIDNDenoiser, WebGPUPathTracer } from 'three-gpu-pathtracer/webgpu'
import { sunDirection, sunPosition } from '@/lib/sun-position'

/**
 * Fotogerçekçi render stüdyosu.
 *
 * Sahne, editörün kendi GLB dışa aktarımıyla (yardımcı çizgiler ve seçim
 * tutamaçları olmadan) alınır ve three-gpu-pathtracer'ın WebGPU yol izleyicisiyle
 * ayrı bir tuvalde işlenir. Düzenleme görünümü etkilenmez: etkileşimli modelleme
 * ile nihai render ayrı süreçlerdir.
 */

const HDRIS = [
  { id: 'meadow', label: 'Gündüz (çayır)', url: '/hdri/meadow_2_1k.hdr' },
  { id: 'sunset', label: 'Gün batımı', url: '/hdri/venice_sunset_1k.hdr' },
  { id: 'studio', label: 'Stüdyo (iç mekân)', url: '/hdri/photo_studio_loft_hall_1k.hdr' },
] as const

const RESOLUTIONS = [
  { id: 'view', label: 'Ekran (önizleme)', size: null },
  { id: '1080p', label: '1080p · 1920×1080', size: [1920, 1080] },
  { id: '2k', label: '2K · 2560×1440', size: [2560, 1440] },
  { id: '4k', label: '4K · 3840×2160', size: [3840, 2160] },
  { id: '8k', label: '8K · 7680×4320', size: [7680, 4320] },
] as const

const TONE_MAPPINGS = {
  agx: { label: 'AgX', value: AgXToneMapping },
  aces: { label: 'ACES Filmic', value: ACESFilmicToneMapping },
  neutral: { label: 'Khronos Neutral', value: NeutralToneMapping },
} as const

type ResolutionId = (typeof RESOLUTIONS)[number]['id']
type HdriId = (typeof HDRIS)[number]['id']
type ToneId = keyof typeof TONE_MAPPINGS

type Settings = {
  hdri: HdriId
  envIntensity: number
  sun: boolean
  sunIntensity: number
  latitude: number
  longitude: number
  utcOffset: number
  date: string
  time: string
  exposure: number
  tone: ToneId
  bounces: number
  samples: number
  denoise: boolean
  resolution: ResolutionId
  background: 'hdri' | 'white'
}

const DEFAULTS: Settings = {
  hdri: 'meadow',
  envIntensity: 1,
  sun: true,
  sunIntensity: 3,
  // İstanbul
  latitude: 41.01,
  longitude: 28.98,
  utcOffset: 3,
  date: new Date().toISOString().slice(0, 10),
  time: '14:00',
  exposure: 1,
  tone: 'agx',
  bounces: 6,
  samples: 256,
  denoise: true,
  resolution: 'view',
  background: 'hdri',
}

type Status =
  | { kind: 'idle' }
  | { kind: 'exporting' }
  | { kind: 'error'; message: string }
  | { kind: 'stage'; stage: string; progress: number | null; samples?: number; seconds?: number }
  | { kind: 'complete'; samples: number; seconds: number }

const STAGE_LABEL: Record<string, string> = {
  building: 'Hızlandırma yapısı kuruluyor',
  compiling: 'Gölgelendiriciler derleniyor',
  rendering: 'Işın izleniyor',
  denoising: 'Gürültü gideriliyor',
}

function sunUtcDate(s: Settings): Date {
  const [y, m, d] = s.date.split('-').map(Number)
  const [hh, mm] = s.time.split(':').map(Number)
  return new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1, (hh ?? 12) - s.utcOffset, mm ?? 0))
}

type Engine = {
  renderer: WebGPURenderer
  pathTracer: WebGPUPathTracer
  scene: Scene
  camera: PerspectiveCamera
  controls: OrbitControls
  sun: DirectionalLight
  sceneRadius: number
  sceneCenter: Vector3
  envCache: Map<string, Texture>
  denoiser: OIDNDenoiser | null
  /** Sabit çıktı çözünürlüğünde tuval, pencere boyutunu izlemez. */
  fixedSize: boolean
  dispose: () => void
}

async function exportSceneGlb(): Promise<ArrayBuffer> {
  const modelExport = useEditor.getState().modelExport
  if (!modelExport) throw new Error('3B görünüm hazır değil; sahne dışa aktarılamadı.')
  const artifact = await modelExport('glb', { download: false, onlyVisible: true })
  if (!artifact) throw new Error('Sahne dışa aktarılamadı.')
  return artifact.blob.arrayBuffer()
}

export function RenderStudio({ onClose }: { onClose: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<Engine | null>(null)
  const pendingSaveRef = useRef(false)
  const [settings, setSettings] = useState<Settings>(DEFAULTS)
  const [status, setStatus] = useState<Status>({ kind: 'exporting' })
  const [ready, setReady] = useState(false)
  const [savedUrl, setSavedUrl] = useState<string | null>(null)

  const update = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }))

  // Motoru bir kez kur: sahneyi dışa aktar, WebGPU yol izleyiciyi başlat.
  useEffect(() => {
    let cancelled = false
    let frame = 0
    const container = containerRef.current!

    ;(async () => {
      if (!('gpu' in navigator)) {
        throw new Error(
          'Bu tarayıcı WebGPU desteklemiyor. Fotogerçekçi render için güncel Chrome, Edge veya Safari 26+ gerekir.',
        )
      }
      const glb = await exportSceneGlb()
      if (cancelled) return
      const gltf = await new GLTFLoader().parseAsync(glb, '')

      const renderer = new WebGPURenderer({ antialias: false, alpha: false })
      await renderer.init()
      if (cancelled) {
        renderer.dispose()
        return
      }
      const device = (renderer.backend as { device?: GPUDevice }).device
      device?.lost.then((info) => {
        if (cancelled || info.reason === 'destroyed') return
        cancelAnimationFrame(frame)
        setStatus({
          kind: 'error',
          message: `GPU bağlantısı koptu (${info.message || info.reason}). Daha düşük çözünürlük veya örnek sayısıyla yeniden deneyin.`,
        })
      })
      renderer.toneMapping = TONE_MAPPINGS[DEFAULTS.tone].value
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.setSize(container.clientWidth, container.clientHeight, false)
      Object.assign(renderer.domElement.style, {
        width: '100%',
        height: '100%',
        objectFit: 'contain',
        display: 'block',
      })
      container.appendChild(renderer.domElement)

      const scene = new Scene()
      scene.add(gltf.scene)
      const box = new Box3().setFromObject(gltf.scene)
      const sceneCenter = box.getCenter(new Vector3())
      const sceneRadius = Math.max(1, box.getSize(new Vector3()).length() / 2)

      const camera = new PerspectiveCamera(
        50,
        container.clientWidth / container.clientHeight,
        0.05,
        sceneRadius * 40,
      )
      camera.position
        .copy(sceneCenter)
        .add(new Vector3(1, 0.65, 1.2).normalize().multiplyScalar(sceneRadius * 2.4))

      const controls = new OrbitControls(camera, renderer.domElement)
      controls.target.copy(sceneCenter)
      controls.update()

      const sun = new DirectionalLight(0xfff4e0, DEFAULTS.sunIntensity)
      scene.add(sun, sun.target)

      const pathTracer = new WebGPUPathTracer(renderer)
      pathTracer.renderScale = 1
      pathTracer.minSamples = 1
      pathTracer.addEventListener('progress', (event) => {
        const { stage, progress, samples } = event as unknown as {
          stage: string
          progress: number | null
          samples?: { min: number; elapsedTime: number }
        }
        setStatus({
          kind: 'stage',
          stage,
          progress,
          samples: samples?.min,
          seconds: samples ? samples.elapsedTime / 1000 : undefined,
        })
      })
      pathTracer.addEventListener('complete', () => {
        pathTracer.getSampleCountsAsync().then((counts) =>
          setStatus({
            kind: 'complete',
            samples: counts.min,
            seconds: counts.elapsedTime / 1000,
          }),
        )
        if (pendingSaveRef.current) {
          pendingSaveRef.current = false
          // Son örneği sun ve aynı görevde tuvali oku: WebGPU tuvali görev bitince temizlenir.
          pathTracer.renderSample()
          renderer.domElement.toBlob((blob) => {
            if (blob) setSavedUrl(URL.createObjectURL(blob))
          }, 'image/png')
        }
      })
      controls.addEventListener('change', () => pathTracer.updateCamera())

      await pathTracer.setScene(scene, camera)
      if (cancelled) return

      const engine: Engine = {
        renderer,
        pathTracer,
        scene,
        camera,
        controls,
        sun,
        sceneRadius,
        sceneCenter,
        envCache: new Map(),
        denoiser: null,
        fixedSize: false,
        dispose: () => {
          controls.dispose()
          for (const texture of engine.envCache.values()) texture.dispose()
          renderer.dispose()
          renderer.domElement.remove()
        },
      }
      engineRef.current = engine

      const loop = () => {
        frame = requestAnimationFrame(loop)
        pathTracer.renderSample()
      }
      loop()
      setReady(true)
    })().catch((error: unknown) => {
      if (!cancelled) {
        setStatus({
          kind: 'error',
          message: error instanceof Error ? error.message : String(error),
        })
      }
    })

    const onResize = () => {
      const engine = engineRef.current
      if (!engine || engine.fixedSize) return
      engine.renderer.setSize(container.clientWidth, container.clientHeight, false)
      engine.camera.aspect = container.clientWidth / container.clientHeight
      engine.camera.updateProjectionMatrix()
      engine.pathTracer.updateCamera()
    }
    const observer = new ResizeObserver(onResize)
    observer.observe(container)

    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      engineRef.current?.dispose()
      engineRef.current = null
    }
  }, [])

  // Ayarları motora uygula.
  useEffect(() => {
    const engine = engineRef.current
    if (!engine) return
    const { renderer, pathTracer, scene, sun, camera, sceneRadius, sceneCenter, envCache } = engine
    let stale = false

    renderer.toneMapping = TONE_MAPPINGS[settings.tone].value
    renderer.toneMappingExposure = settings.exposure
    pathTracer.maxBounces = settings.bounces
    pathTracer.maxSamples = settings.samples

    const position = sunPosition(settings.latitude, settings.longitude, sunUtcDate(settings))
    const [x, y, z] = sunDirection(position)
    sun.visible = settings.sun && position.elevation > 0
    sun.intensity = settings.sunIntensity
    sun.position
      .set(x, y, z)
      .multiplyScalar(sceneRadius * 4)
      .add(sceneCenter)
    sun.target.position.copy(sceneCenter)

    const resolution = RESOLUTIONS.find((r) => r.id === settings.resolution)!
    const container = containerRef.current!
    if (resolution.size) {
      const [w, h] = resolution.size
      engine.fixedSize = true
      renderer.setPixelRatio(1)
      renderer.setSize(w, h, false)
      camera.aspect = w / h
    } else {
      engine.fixedSize = false
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.setSize(container.clientWidth, container.clientHeight, false)
      camera.aspect = container.clientWidth / container.clientHeight
    }
    camera.updateProjectionMatrix()

    if (settings.denoise && !engine.denoiser) {
      engine.denoiser = new OIDNDenoiser({
        initUNetFromURL,
        auxWeightsUrl: '/denoise/rt_hdr_alb_nrm.tza',
      })
    }
    pathTracer.setDenoiser(settings.denoise ? engine.denoiser : null)

    const hdri = HDRIS.find((h) => h.id === settings.hdri)!
    const applyEnvironment = (texture: Texture) => {
      if (stale) return
      scene.environment = texture
      scene.environmentIntensity = settings.envIntensity
      scene.background = settings.background === 'white' ? new Color(0xffffff) : texture
      scene.backgroundIntensity = settings.envIntensity
      pathTracer.updateEnvironment()
      pathTracer.updateLights()
      pathTracer.updateCamera()
      pathTracer.reset()
    }
    const cached = envCache.get(hdri.id)
    if (cached) applyEnvironment(cached)
    else
      new HDRLoader().loadAsync(hdri.url).then((texture) => {
        texture.mapping = EquirectangularReflectionMapping
        envCache.set(hdri.id, texture)
        applyEnvironment(texture)
      })

    return () => {
      stale = true
    }
  }, [settings, ready])

  useEffect(
    () => () => {
      if (savedUrl) URL.revokeObjectURL(savedUrl)
    },
    [savedUrl],
  )

  const startFinalRender = useCallback(() => {
    const engine = engineRef.current
    if (!engine) return
    setSavedUrl(null)
    pendingSaveRef.current = true
    engine.pathTracer.reset()
  }, [])

  const resetCamera = () => {
    const engine = engineRef.current
    if (!engine) return
    const { camera, controls, sceneCenter, sceneRadius } = engine
    camera.position
      .copy(sceneCenter)
      .add(new Vector3(1, 0.65, 1.2).normalize().multiplyScalar(sceneRadius * 2.4))
    controls.target.copy(sceneCenter)
    controls.update()
  }

  const busy = status.kind === 'exporting' || (status.kind === 'stage' && pendingSaveRef.current)
  const field = 'flex items-center justify-between gap-2 text-xs'
  const input = 'h-7 rounded-md border border-border/60 bg-background px-1.5 text-xs'

  return (
    <div className="fixed inset-0 z-[100] flex bg-neutral-950">
      <div className="relative flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 items-center gap-3 border-border/40 border-b bg-sidebar px-4 text-sm">
          <Camera className="h-4 w-4" />
          <span className="font-medium">Fotogerçekçi render</span>
          <span className="text-muted-foreground text-xs">
            {status.kind === 'exporting' && 'Sahne hazırlanıyor…'}
            {status.kind === 'error' && <span className="text-red-400">{status.message}</span>}
            {status.kind === 'stage' &&
              `${STAGE_LABEL[status.stage] ?? status.stage}${
                status.samples !== undefined ? ` · ${status.samples} örnek` : ''
              }${status.seconds !== undefined ? ` · ${status.seconds.toFixed(1)} sn` : ''}${
                status.progress !== null && status.stage !== 'rendering'
                  ? ` · %${Math.round(status.progress * 100)}`
                  : ''
              }`}
            {status.kind === 'complete' &&
              `Tamamlandı · ${status.samples} örnek · ${status.seconds.toFixed(1)} sn`}
          </span>
          <button
            aria-label="Kapat"
            className="ml-auto rounded-md p-1.5 hover:bg-white/10"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="relative min-h-0 flex-1 bg-neutral-900" ref={containerRef}>
          {!ready && status.kind !== 'error' && (
            <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          )}
        </div>
      </div>

      <aside className="flex w-80 shrink-0 flex-col gap-3 overflow-y-auto border-border/40 border-l bg-sidebar p-4 text-sidebar-foreground">
        <section className="flex flex-col gap-2">
          <h3 className="font-medium text-sm">Çıktı</h3>
          <label className={field}>
            Çözünürlük
            <select
              className={input}
              onChange={(e) => update({ resolution: e.target.value as ResolutionId })}
              value={settings.resolution}
            >
              {RESOLUTIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label className={field}>
            Örnek sayısı (piksel başına)
            <select
              className={input}
              onChange={(e) => update({ samples: Number(e.target.value) })}
              value={settings.samples}
            >
              {[16, 64, 256, 1024, 4096].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className={field}>
            Işık sekmesi
            <input
              className={`${input} w-16`}
              max={32}
              min={1}
              onChange={(e) => update({ bounces: Math.max(1, Number(e.target.value) || 1) })}
              type="number"
              value={settings.bounces}
            />
          </label>
          <label className={field}>
            <span>Gürültü giderme (OIDN)</span>
            <input
              checked={settings.denoise}
              onChange={(e) => update({ denoise: e.target.checked })}
              type="checkbox"
            />
          </label>
          {settings.resolution === '8k' && (
            <p className="text-[11px] text-amber-400">
              8K, GPU belleği ve 8192 piksellik doku sınırı gerektirir; zayıf donanımda başarısız
              olabilir.
            </p>
          )}
        </section>

        <section className="flex flex-col gap-2 border-border/40 border-t pt-3">
          <h3 className="font-medium text-sm">Ortam ışığı</h3>
          <label className={field}>
            HDRI
            <select
              className={input}
              onChange={(e) => update({ hdri: e.target.value as HdriId })}
              value={settings.hdri}
            >
              {HDRIS.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label}
                </option>
              ))}
            </select>
          </label>
          <label className={field}>
            Yoğunluk
            <input
              max={4}
              min={0}
              onChange={(e) => update({ envIntensity: Number(e.target.value) })}
              step={0.05}
              type="range"
              value={settings.envIntensity}
            />
          </label>
          <label className={field}>
            Arka plan
            <select
              className={input}
              onChange={(e) => update({ background: e.target.value as Settings['background'] })}
              value={settings.background}
            >
              <option value="hdri">HDRI görüntüsü</option>
              <option value="white">Düz beyaz</option>
            </select>
          </label>
        </section>

        <section className="flex flex-col gap-2 border-border/40 border-t pt-3">
          <label className="flex items-center justify-between font-medium text-sm">
            Güneş (konum ve saate göre)
            <input
              checked={settings.sun}
              onChange={(e) => update({ sun: e.target.checked })}
              type="checkbox"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs">
              Enlem
              <input
                className={input}
                onChange={(e) => update({ latitude: Number(e.target.value) })}
                step={0.01}
                type="number"
                value={settings.latitude}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              Boylam
              <input
                className={input}
                onChange={(e) => update({ longitude: Number(e.target.value) })}
                step={0.01}
                type="number"
                value={settings.longitude}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              Tarih
              <input
                className={input}
                onChange={(e) => update({ date: e.target.value })}
                type="date"
                value={settings.date}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              Saat
              <input
                className={input}
                onChange={(e) => update({ time: e.target.value })}
                type="time"
                value={settings.time}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              UTC farkı (sa)
              <input
                className={input}
                onChange={(e) => update({ utcOffset: Number(e.target.value) })}
                step={0.5}
                type="number"
                value={settings.utcOffset}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              Güneş gücü
              <input
                max={10}
                min={0}
                onChange={(e) => update({ sunIntensity: Number(e.target.value) })}
                step={0.1}
                type="range"
                value={settings.sunIntensity}
              />
            </label>
          </div>
          {(() => {
            const p = sunPosition(settings.latitude, settings.longitude, sunUtcDate(settings))
            return (
              <p className="text-[11px] text-muted-foreground">
                Güneş yüksekliği {p.elevation.toFixed(1)}°, azimut {p.azimuth.toFixed(1)}°
                {p.elevation <= 0 ? ' (ufkun altında, yalnızca ortam ışığı)' : ''}. Plan kuzeyi −Z
                kabul edilir.
              </p>
            )
          })()}
        </section>

        <section className="flex flex-col gap-2 border-border/40 border-t pt-3">
          <h3 className="font-medium text-sm">Kamera ve renk</h3>
          <label className={field}>
            Pozlama
            <input
              max={4}
              min={0.1}
              onChange={(e) => update({ exposure: Number(e.target.value) })}
              step={0.05}
              type="range"
              value={settings.exposure}
            />
          </label>
          <label className={field}>
            Ton eşleme
            <select
              className={input}
              onChange={(e) => update({ tone: e.target.value as ToneId })}
              value={settings.tone}
            >
              {(Object.keys(TONE_MAPPINGS) as ToneId[]).map((id) => (
                <option key={id} value={id}>
                  {TONE_MAPPINGS[id].label}
                </option>
              ))}
            </select>
          </label>
          <button
            className="flex items-center justify-center gap-1.5 rounded-lg border border-border/60 py-1.5 text-xs hover:bg-white/5"
            disabled={!ready}
            onClick={resetCamera}
            type="button"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Kamerayı sıfırla
          </button>
          <p className="text-[11px] text-muted-foreground">
            Görüntüde sürükleyerek döndürün, sağ tuşla kaydırın, tekerlekle yakınlaşın.
          </p>
        </section>

        <div className="mt-auto flex flex-col gap-2 border-border/40 border-t pt-3">
          <button
            className="flex items-center justify-center gap-2 rounded-lg bg-primary py-2 font-medium text-primary-foreground text-sm disabled:opacity-50"
            disabled={!ready || busy}
            onClick={startFinalRender}
            type="button"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            Render al ({settings.samples} örnek)
          </button>
          {savedUrl && (
            <a
              className="flex items-center justify-center gap-2 rounded-lg border border-border/60 py-2 text-sm hover:bg-white/5"
              download={`render-${settings.resolution}.png`}
              href={savedUrl}
            >
              <Download className="h-4 w-4" /> PNG indir
            </a>
          )}
        </div>
      </aside>
    </div>
  )
}
