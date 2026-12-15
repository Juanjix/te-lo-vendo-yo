/**
 * Canvas player for the offline-rendered sequence. Compressed frames are kept as Blobs
 * (≈ 30–90 KB each); only a small LRU of decoded ImageBitmaps lives in memory. While a frame is
 * missing or decoding, the nearest available frame is shown, so fast scrolling never blanks.
 */
import { frameIndexAt, frameUrl, loadOrder, type SequenceVariant } from '../config/sequence'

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
}

export class SequencePlayer {
  private readonly blobs = new Map<number, Blob>()
  private readonly bitmaps = new Map<number, ImageBitmap>()
  private readonly decoding = new Map<number, Promise<ImageBitmap | null>>()
  private readonly abort = new AbortController()
  private readonly started = performance.now()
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
    private readonly onFirstFrame?: () => void,
  ) {
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
    ).connection
    this.keyframesOnly =
      Boolean(connection?.saveData) || /(^|-)2g$/.test(connection?.effectiveType ?? '')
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

  private decode(index: number): Promise<ImageBitmap | null> {
    const cached = this.bitmaps.get(index)
    if (cached) {
      this.bitmaps.delete(index)
      this.bitmaps.set(index, cached) // refresh LRU position
      return Promise.resolve(cached)
    }
    const pending = this.decoding.get(index)
    if (pending) return pending
    const blob = this.blobs.get(index)
    if (!blob) return Promise.resolve(null)
    const job = createImageBitmap(blob)
      .then((bitmap) => {
        this.decoding.delete(index)
        if (this.disposed) {
          bitmap.close()
          return null
        }
        this.bitmaps.set(index, bitmap)
        while (this.bitmaps.size > this.variant.cacheSize) {
          const [oldest, old] = this.bitmaps.entries().next().value as [number, ImageBitmap]
          if (oldest === this.shown) break
          old.close()
          this.bitmaps.delete(oldest)
        }
        return bitmap
      })
      .catch(() => {
        this.decoding.delete(index)
        return null
      })
    this.decoding.set(index, job)
    return job
  }

  setTime(time: number) {
    this.current = frameIndexAt(this.variant, time)
    void this.show(this.current)
  }

  setVisible(visible: boolean) {
    this.visible = visible
    if (visible) void this.show(this.current)
  }

  private async show(target: number) {
    if (this.disposed || !this.visible) return
    const index = this.nearestLoaded(target)
    if (index < 0 || index === this.shown) return
    const bitmap = await this.decode(index)
    if (!bitmap || this.disposed || this.nearestLoaded(this.current) !== index) {
      if (bitmap && index === this.nearestLoaded(this.current)) this.draw(bitmap, index)
      return
    }
    this.draw(bitmap, index)
  }

  private draw(bitmap: ImageBitmap, index: number) {
    const ctx = this.canvas.getContext('2d')
    if (!ctx) return
    const box = this.canvas.getBoundingClientRect()
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
    const w = Math.min(Math.round(box.width * ratio), this.variant.width * 1.25)
    const h = Math.round((w / box.width) * box.height)
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
    // object-fit: cover
    const scale = Math.max(w / bitmap.width, h / bitmap.height)
    const dw = bitmap.width * scale
    const dh = bitmap.height * scale
    const landscape = w / h >= 1.2
    const shift = landscape ? this.variant.offsetX * w : 0
    ctx.fillStyle = '#0b0d10'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(bitmap, (w - dw) / 2 + shift, (h - dh) * this.variant.anchorY, dw, dh)
    this.shown = index
    this.canvas.dataset.frame = String(index)
    if (this.firstFrameMs === null) {
      this.firstFrameMs = Math.round(performance.now() - this.started)
      this.onFirstFrame?.()
    }
  }

  stats(): SequenceStats {
    let px = 0
    this.bitmaps.forEach((b) => (px += b.width * b.height))
    return {
      variant: this.variant.id,
      loaded: this.blobs.size,
      total: this.variant.count,
      failed: this.failed,
      bytes: this.bytes,
      decoded: this.bitmaps.size,
      decodedMB: Math.round((px * 4) / 1e5) / 10,
      firstFrameMs: this.firstFrameMs,
      allLoadedMs: this.allLoadedMs,
      keyframesOnly: this.keyframesOnly,
    }
  }

  dispose() {
    this.disposed = true
    this.abort.abort()
    this.bitmaps.forEach((b) => b.close())
    this.bitmaps.clear()
    this.blobs.clear()
  }
}
