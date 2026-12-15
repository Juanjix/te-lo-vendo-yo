import {
  CanvasTexture,
  Color,
  DoubleSide,
  LineBasicMaterial,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  ShadowMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type Material,
  type Texture,
} from 'three'

/**
 * PBR material library for the procedural machine. Original values, no external textures:
 * the few textures used are generated on a canvas at runtime (CSP-compatible, no downloads).
 */
export interface MaterialLibrary {
  paint: MeshPhysicalMaterial
  paintShade: MeshPhysicalMaterial
  rim: MeshPhysicalMaterial
  steel: MeshStandardMaterial
  graphite: MeshStandardMaterial
  chrome: MeshStandardMaterial
  rubber: MeshStandardMaterial
  rubberSidewall: MeshStandardMaterial
  glass: MeshPhysicalMaterial
  wear: MeshStandardMaterial
  lens: MeshStandardMaterial
  amber: MeshStandardMaterial
  fabric: MeshStandardMaterial
  floor: ShadowMaterial
  floorGlow: MeshBasicMaterial
  edges: LineBasicMaterial
  grid: LineBasicMaterial
  shadowBlob: MeshStandardMaterial
  dispose(): void
}

/** Subtle orange-peel / brushed noise so painted panels break up highlights. */
function noiseTexture(size = 256, contrast = 18): Texture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const img = ctx.createImageData(size, size)
  let seed = 7
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (rand() - 0.5) * contrast
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v
    img.data[i + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  const tex = new CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.repeat.set(6, 6)
  return tex
}

/** Radial gradient on a canvas: contact blob (dark) or studio light pool (light). */
function radialTexture(stops: Array<[number, string]>): Texture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 128)
  for (const [at, color] of stops) g.addColorStop(at, color)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  return tex
}

/** Soft radial gradient used as a contact-shadow blob under the machine. */
function blobTexture(): Texture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 128)
  g.addColorStop(0, 'rgba(0,0,0,0.85)')
  g.addColorStop(0.55, 'rgba(0,0,0,0.35)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  return tex
}

export function createMaterials(): MaterialLibrary {
  const noise = noiseTexture()
  const blob = blobTexture()
  const pool = radialTexture([
    [0, 'rgba(170,178,190,0.22)'],
    [0.45, 'rgba(120,128,140,0.08)'],
    [1, 'rgba(0,0,0,0)'],
  ])

  const paint = new MeshPhysicalMaterial({
    name: 'tlv-paint-yellow',
    color: new Color('#f0b400'),
    roughness: 0.32,
    metalness: 0.05,
    clearcoat: 0.75,
    clearcoatRoughness: 0.18,
    bumpMap: noise,
    bumpScale: 0.12,
  })
  const paintShade = paint.clone()
  paintShade.name = 'tlv-paint-yellow-shade'
  paintShade.color = new Color('#c98f05')
  paintShade.roughness = 0.45

  const rim = paint.clone()
  rim.name = 'tlv-paint-rim'
  rim.side = DoubleSide

  const lib: Omit<MaterialLibrary, 'dispose'> = {
    paint,
    paintShade,
    rim,
    steel: new MeshStandardMaterial({
      name: 'tlv-steel',
      color: '#2d3034',
      roughness: 0.5,
      metalness: 0.75,
    }),
    graphite: new MeshStandardMaterial({
      name: 'tlv-graphite',
      color: '#16181b',
      roughness: 0.62,
      metalness: 0.35,
    }),
    chrome: new MeshStandardMaterial({
      name: 'tlv-chrome',
      color: '#e4e8ec',
      roughness: 0.12,
      metalness: 1,
    }),
    rubber: new MeshStandardMaterial({
      name: 'tlv-rubber',
      color: '#141414',
      roughness: 0.9,
      metalness: 0,
    }),
    rubberSidewall: new MeshStandardMaterial({
      name: 'tlv-rubber-sidewall',
      color: '#1b1b1b',
      roughness: 0.82,
      metalness: 0,
      bumpMap: noise,
      bumpScale: 0.2,
    }),
    glass: new MeshPhysicalMaterial({
      name: 'tlv-glass',
      color: '#1d2933',
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      opacity: 0.38,
      envMapIntensity: 1.6,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      depthWrite: false,
    }),
    wear: new MeshStandardMaterial({
      name: 'tlv-worn-steel',
      color: '#5b6067',
      roughness: 0.35,
      metalness: 0.9,
    }),
    lens: new MeshStandardMaterial({
      name: 'tlv-lens',
      color: '#f4f1e6',
      emissive: '#fff1c8',
      emissiveIntensity: 0.55,
      roughness: 0.1,
    }),
    amber: new MeshStandardMaterial({
      name: 'tlv-beacon',
      color: '#ff9a1f',
      emissive: '#ff8a00',
      emissiveIntensity: 0.6,
      roughness: 0.25,
    }),
    fabric: new MeshStandardMaterial({ name: 'tlv-seat', color: '#202224', roughness: 0.95 }),
    floor: new ShadowMaterial({ name: 'tlv-studio-floor', color: '#000000', opacity: 0.6 }),
    floorGlow: new MeshBasicMaterial({
      name: 'tlv-light-pool',
      map: pool,
      transparent: true,
      depthWrite: false,
    }),
    edges: new LineBasicMaterial({
      name: 'tlv-blueprint-edges',
      color: '#7fb6e6',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
    grid: new LineBasicMaterial({
      name: 'tlv-blueprint-grid',
      color: '#2c5f86',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
    shadowBlob: new MeshStandardMaterial({
      name: 'tlv-contact',
      map: blob,
      transparent: true,
      depthWrite: false,
      color: '#ffffff',
      roughness: 1,
    }),
  }

  // Push surfaces slightly back so blueprint edge lines are not lost to z-fighting.
  for (const m of Object.values(lib) as Material[]) {
    if (m.type.startsWith('Mesh')) {
      m.polygonOffset = true
      m.polygonOffsetFactor = 1
      m.polygonOffsetUnits = 1
    }
  }

  return {
    ...lib,
    dispose() {
      for (const m of Object.values(lib) as Material[]) m.dispose()
      noise?.dispose()
      blob?.dispose()
      pool?.dispose()
    },
  }
}
