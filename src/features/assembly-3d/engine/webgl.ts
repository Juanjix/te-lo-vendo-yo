/** WebGL capability probe. Kept out of the three.js chunk so pages can decide before downloading it. */
export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas')
    const gl = (canvas.getContext('webgl2') ||
      canvas.getContext('webgl')) as WebGLRenderingContext | null
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

/** Device hint for quality: low memory or few cores get the lighter preset. */
export function preferredQuality(): 'high' | 'medium' {
  const nav = navigator as Navigator & { deviceMemory?: number }
  const lowMemory = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4
  const fewCores = (navigator.hardwareConcurrency || 8) <= 4
  const small = window.matchMedia('(max-width: 767.98px)').matches
  return lowMemory || fewCores || small ? 'medium' : 'high'
}
