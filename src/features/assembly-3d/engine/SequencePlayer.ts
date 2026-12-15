/**
 * Canvas player for offline-rendered sequences (RFC-002.2, hardened in RFC-002.3).
 *
 * - Compressed frames are kept as Blobs (≈ 15–35 KB each); only a small LRU of decoded frames
 *   lives in memory, and it is halved on devices that report ≤ 4 GB (`navigator.deviceMemory`).
 * - Decoding uses `createImageBitmap` (off the main thread) and falls back to `HTMLImageElement`
 *   + `decode()` where it is missing; every decoded frame is released (`close()` / object URL
 *   revoked) on eviction and on `dispose()`.
 * - While a frame is missing or decoding, the nearest available frame is shown.
 * - The Network Information API is optional: when present and asking to save data (or on 2G),
 *   only keyframes are downloaded; when absent, nothing is assumed.
 * - If a 2D canvas context is unavailable, `onError` fires and the caller keeps its poster.
 */
import {
  frameIndexAt,
  frameIndexAtProgress,
  frameUrl,
  loadOrder,
  type SequenceVariant,
} from '../config/sequence'

export interface SequenceStats {
  variant: string
  loaded: number
  total: number
  failed: number
  bytes: number
  decoded: number
  decodedMB: number
  firstFrameMs: number | null
  allLoadedMs: number | null
  keyframesOnly: boolean
  decoder: 'createImageBitmap' | 'image-element'
  cacheSize: number
}

interface DecodedFrame {
  readonly source: CanvasImageSource
  readonly width: number
  readonly height: number
  close(): void
}

type Decoder = (blob: Blob) => Promise<DecodedFrame>

const bitmapDecoder: Decoder = async (blob) => {
  const bitmap = await createImageBitmap(blob)
  return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() }
}

const imageDecoder: Decoder = async (blob) => {
  const url = URL.createObjectURL(blob)
  const img = new Image()
  img.src = url
  try {
    await img.decode()
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
  return {
    source: img,
    width: img.naturalWidth,
    height: img.naturalHeight,
    close: () => URL.revokeObjectURL(url),
  }
}

export interface SequencePlayerOptions {
  onFirstFrame?: () => void
  onError?: () => void
  /** Test hook: force the image-element decoder. */
  forceImageDecoder?: boolean
}

export class SequencePlayer {
  private readonly blobs = new Map<number, Blob>()
  private readonly frames = new Map<number, DecodedFrame>()
  private readonly decoding = new Map<number, Promise<DecodedFrame | null>>()
  private readonly abort = new AbortController()
  private readonly started = performance.now()
  private readonly ctx: CanvasRenderingContext2D | null
  private readonly decoder: Decoder
  private readonly decoderName: SequenceStats['decoder']
  private readonly cacheSize: number
  private current = 0
  private shown = -1
  private visible = true
  private disposed = false
  private bytes = 0
  private failed = 0
  private firstFrameMs: number | null = null
  private allLoadedMs: number | null = null
  private readonly keyframesOnly: boolean

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly variant: SequenceVariant,
    private readonly options: SequencePlayerOptions = {},
  ) {
    this.ctx = canvas.getContext('2d')
    const useBitmap = typeof createImageBitmap === 'function' && !options.forceImageDecoder
    this.decoder = useBitmap ? bitmapDecoder : imageDecoder
    this.decoderName = useBitmap ? 'createImageBitmap' : 'image-element'
    const nav = navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string }
      deviceMemory?: number
    }
    this.keyframesOnly =
      Boolean(nav.connection?.saveData) || /(^|-)2g$/.test(nav.connection?.effectiveType ?? '')
    this.cacheSize =
      typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4
        ? Math.max(4, Math.floor(variant.cacheSize / 2))
        : variant.cacheSize
    if (!this.ctx) {
      queueMicrotask(() => options.onError?.())
      return
    }
    void this.load()
  }

  private async load() {
    let order = loadOrder(this.variant)
    if (this.keyframesOnly)
      order = order.filter(
        (i) => i % this.variant.keyframeEvery === 0 || i === this.variant.count - 1,
      )
    let cursor = 0
    const worker = async () => {
      while (!this.disposed && cursor < order.length) {
        const index = order[cursor++]!
        await this.fetchFrame(index)
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()])
    if (!this.disposed) this.allLoadedMs = Math.round(performance.now() - this.started)
  }

  private async fetchFrame(index: number, attempt = 0): Promise<void> {
    try {
      const res = await fetch(frameUrl(this.variant, index), { signal: this.abort.signal })
      if (!res.ok) throw new Error(String(res.status))
      const blob = await res.blob()
      if (this.disposed) return
      this.blobs.set(index, blob)
      this.bytes += blob.size
      if (this.shown < 0 || Math.abs(index - this.current) < Math.abs(this.shown - this.current))
        void this.show(this.current)
    } catch (error) {
      if (this.disposed || (error as Error).name === 'AbortError') return
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)))
        return this.fetchFrame(index, attempt + 1)
      }
      this.failed++
    }
  }

  private nearestLoaded(index: number): number {
    if (this.blobs.has(index)) return index
    for (let d = 1; d < this.variant.count; d++) {
      if (this.blobs.has(index - d)) return index - d
      if (this.blobs.has(index + d)) return index + d
    }
    return -1
  }

  private decode(index: number): Promise<DecodedFrame | null> {
    const cached = this.frames.get(index)
    if (cached) {
      this.frames.delete(index)
      this.frames.set(index, cached) // refresh LRU position
      return Promise.resolve(cached)
    }
    const pending = this.decoding.get(index)
    if (pending) return pending
    const blob = this.blobs.get(index)
    if (!blob) return Promise.resolve(null)
    const job = this.decoder(blob)
      .then((frame) => {
        this.decoding.delete(index)
        if (this.disposed) {
          frame.close()
          return null
        }
        this.frames.set(index, frame)
        for (const [key, old] of this.frames) {
          if (this.frames.size <= this.cacheSize) break
          if (key === this.shown || key === index) continue
          old.close()
          this.frames.delete(key)
        }
        return frame
      })
      .catch(() => {
        this.decoding.delete(index)
        return null
      })
    this.decoding.set(index, job)
    return job
  }

  /** Assembly sequences: timeline time 0–6. */
  setTime(time: number) {
    this.current = frameIndexAt(this.variant, time)
    void this.show(this.current)
  }

  /** Free-running sequences (vehicle turntable): progress 0–1. */
  setProgress(progress: number) {
    this.current = frameIndexAtProgress(this.variant, progress)
    void this.show(this.current)
  }

  setVisible(visible: boolean) {
    this.visible = visible
    if (visible) void this.show(this.current)
  }

  private async show(target: number) {
    if (this.disposed || !this.visible || !this.ctx) return
    const index = this.nearestLoaded(target)
    if (index < 0 || index === this.shown) return
    const frame = await this.decode(index)
    if (!frame || this.disposed) return
    // Only draw if this is still the best frame for the latest request.
    if (index !== this.nearestLoaded(this.current)) return
    this.draw(frame, index)
  }

  private draw(frame: DecodedFrame, index: number) {
    const ctx = this.ctx!
    const box = this.canvas.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) return
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
    const w = Math.min(Math.round(box.width * ratio), Math.round(this.variant.width * 1.25))
    const h = Math.round((w / box.width) * box.height)
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
    const scale = Math.max(w / frame.width, h / frame.height) * (this.variant.zoom ?? 1) // cover × zoom
    const dw = frame.width * scale
    const dh = frame.height * scale
    const shift = w / h >= 1.2 ? this.variant.offsetX * w : 0
    const dx = (w - dw) / 2 + shift
    const dy = (h - dh) * this.variant.anchorY
    ctx.fillStyle = '#0b0d10'
    ctx.fillRect(0, 0, w, h)
    // When the frame does not cover the box (zoom < 1 or a lateral shift), extend its edge
    // pixels into the gap so the studio background continues seamlessly instead of a visible seam.
    const fw = frame.width
    const fh = frame.height
    if (dx > 0) ctx.drawImage(frame.source, 0, 0, 1, fh, 0, dy, Math.ceil(dx) + 1, dh)
    if (dx + dw < w)
      ctx.drawImage(
        frame.source,
        fw - 1,
        0,
        1,
        fh,
        Math.floor(dx + dw) - 1,
        dy,
        w - dx - dw + 2,
        dh,
      )
    if (dy > 0) ctx.drawImage(frame.source, 0, 0, fw, 1, 0, 0, w, Math.ceil(dy) + 1)
    if (dy + dh < h)
      ctx.drawImage(frame.source, 0, fh - 1, fw, 1, 0, Math.floor(dy + dh) - 1, w, h - dy - dh + 2)
    ctx.drawImage(frame.source, dx, dy, dw, dh)
    this.shown = index
    this.canvas.dataset.frame = String(index)
    if (this.firstFrameMs === null) {
      this.firstFrameMs = Math.round(performance.now() - this.started)
      this.options.onFirstFrame?.()
    }
  }

  stats(): SequenceStats {
    let px = 0
    this.frames.forEach((f) => (px += f.width * f.height))
    return {
      variant: this.variant.id,
      loaded: this.blobs.size,
      total: this.variant.count,
      failed: this.failed,
      bytes: this.bytes,
      decoded: this.frames.size,
      decodedMB: Math.round((px * 4) / 1e5) / 10,
      firstFrameMs: this.firstFrameMs,
      allLoadedMs: this.allLoadedMs,
      keyframesOnly: this.keyframesOnly,
      decoder: this.decoderName,
      cacheSize: this.cacheSize,
    }
  }

  get isDisposed() {
    return this.disposed
  }

  dispose() {
    this.disposed = true
    this.abort.abort()
    this.frames.forEach((f) => f.close())
    this.frames.clear()
    this.blobs.clear()
  }
}
