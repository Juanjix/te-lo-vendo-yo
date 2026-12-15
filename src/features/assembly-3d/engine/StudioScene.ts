/**
 * Real-time studio for the assembly experience (RFC-002.2). Plain three.js (no React renderer):
 * the scene renders ON DEMAND — only when the timeline state, the size or the visibility changes —
 * so an idle page costs no GPU time. All resources are released by `dispose()`.
 */
import {
  NeutralToneMapping,
  BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  LineSegments,
  Mesh,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
  type Texture,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { AssemblyState } from '../config/timeline'
import { buildBackhoe, type BackhoeModel } from '../model/buildBackhoe'
import { createMaterials, type MaterialLibrary } from '../model/materials'

export type StudioQuality = 'high' | 'medium'

export interface StudioOptions {
  quality: StudioQuality
  /** Transparent canvas so page typography can sit behind the machine. */
  transparent?: boolean
  /** Fraction of the width the subject is moved to the right on landscape viewports (room for text). */
  shiftX?: number
  onContextLost?: () => void
}

export interface StudioInfo {
  triangles: number
  meshes: number
  geometries: number
  textures: number
  drawCalls: number
  pixelRatio: number
  buildMs: number
}

const BACKGROUND = new Color('#0b0d10')
const BLUEPRINT_BG = new Color('#0a1622')
const BLUEPRINT_TINT = new Color('#58697a')

export class StudioScene {
  readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(30, 16 / 9, 0.1, 120)
  private readonly materials: MaterialLibrary
  private readonly model: BackhoeModel
  private readonly envTexture: Texture
  private readonly key: DirectionalLight
  private readonly rimCool: DirectionalLight
  private readonly rimWarm: DirectionalLight
  private readonly hemi: HemisphereLight
  private readonly grid: LineSegments
  private readonly bg = BACKGROUND.clone()
  private readonly target = new Vector3()
  private readonly paintBase: Color
  private readonly shadeBase: Color
  private state: AssemblyState | null = null
  private dirty = true
  private visible = true
  private disposed = false
  private width = 1
  private height = 1
  readonly buildMs: number

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: StudioOptions,
  ) {
    const started = performance.now()
    const high = options.quality === 'high'
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: high,
      alpha: Boolean(options.transparent),
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = NeutralToneMapping
    this.renderer.toneMappingExposure = 0.95
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFSoftShadowMap
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, high ? 1.75 : 1.25))
    canvas.addEventListener('webglcontextlost', this.handleContextLost, false)

    if (!options.transparent) this.scene.background = this.bg
    this.scene.fog = new Fog(BACKGROUND, 14, 34)

    const pmrem = new PMREMGenerator(this.renderer)
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    this.scene.environment = this.envTexture
    this.scene.environmentIntensity = 0.32

    this.materials = createMaterials()
    this.model = buildBackhoe(this.materials)
    this.paintBase = this.materials.paint.color.clone()
    this.shadeBase = this.materials.paintShade.color.clone()
    this.scene.add(this.model.root)

    // Studio floor with a soft contact blob; fog fades it into darkness (no visible horizon).
    const floor = new Mesh(new CircleGeometry(40, 64), this.materials.floor)
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    this.scene.add(floor)
    const pool = new Mesh(new PlaneGeometry(26, 26), this.materials.floorGlow)
    pool.rotation.x = -Math.PI / 2
    pool.position.set(-0.3, 0.01, 0)
    this.scene.add(pool)
    const blob = new Mesh(new PlaneGeometry(9.5, 4.2), this.materials.shadowBlob)
    blob.rotation.x = -Math.PI / 2
    blob.position.set(-0.4, 0.02, 0)
    this.scene.add(blob)

    this.grid = this.createGrid()
    this.scene.add(this.grid)

    // Lighting: warm key with shadows, cool and warm rims to draw the silhouette, low fill.
    this.key = new DirectionalLight('#fff3df', 3.1)
    this.key.position.set(3, 11, 5)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024)
    this.key.shadow.camera.left = -7
    this.key.shadow.camera.right = 7
    this.key.shadow.camera.top = 7
    this.key.shadow.camera.bottom = -7
    this.key.shadow.camera.far = 40
    this.key.shadow.bias = -0.0004
    this.key.shadow.normalBias = 0.02
    this.key.shadow.radius = 4
    this.rimCool = new DirectionalLight('#9cc3ff', 3.2)
    this.rimCool.position.set(-8, 4.5, -6)
    this.rimWarm = new DirectionalLight('#ffc77a', 1.5)
    this.rimWarm.position.set(7, 3, -8)
    this.hemi = new HemisphereLight('#b9c6d3', '#0a0a0a', 0.12)
    this.scene.add(this.key, this.rimCool, this.rimWarm, this.hemi)

    this.buildMs = Math.round(performance.now() - started)
  }

  private createGrid(): LineSegments {
    const size = 30
    const step = 0.5
    const v: number[] = []
    for (let i = -size; i <= size; i += step) {
      v.push(i, 0.006, -size, i, 0.006, size, -size, 0.006, i, size, 0.006, i)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(v, 3))
    const grid = new LineSegments(g, this.materials.grid)
    grid.name = 'blueprint-grid'
    return grid
  }

  private handleContextLost = (event: Event) => {
    event.preventDefault()
    this.options.onContextLost?.()
  }

  setSize(width: number, height: number) {
    this.width = Math.max(1, Math.round(width))
    this.height = Math.max(1, Math.round(height))
    this.renderer.setSize(this.width, this.height, false)
    this.camera.aspect = this.width / this.height
    const shift = this.camera.aspect >= 1.2 ? (this.options.shiftX ?? 0) : 0
    if (shift)
      this.camera.setViewOffset(
        this.width,
        this.height,
        -shift * this.width,
        0,
        this.width,
        this.height,
      )
    else this.camera.clearViewOffset()
    this.dirty = true
    this.renderIfNeeded()
  }

  setVisible(visible: boolean) {
    this.visible = visible
    this.renderIfNeeded()
  }

  apply(state: AssemblyState) {
    this.state = state
    this.dirty = true
    this.renderIfNeeded()
  }

  private applyState(state: AssemblyState) {
    for (const [id, group] of Object.entries(this.model.parts) as Array<
      [keyof AssemblyState['parts'], Group]
    >) {
      const pose = state.parts[id]
      const pivot = group.userData.pivot as [number, number, number]
      group.position.set(
        pivot[0] + pose.position[0],
        pivot[1] + pose.position[1],
        pivot[2] + pose.position[2],
      )
      group.rotation.set(pose.rotation[0], pose.rotation[1], pose.rotation[2])
    }

    const { camera: cam, look } = state
    // Responsive framing: portrait viewports pull the camera back instead of cropping the machine.
    const aspect = this.camera.aspect
    const fit = aspect < 1.5 ? Math.pow(1.5 / aspect, 0.6) : 1
    this.target.set(cam.target[0], cam.target[1], cam.target[2])
    const p = new Vector3(cam.position[0], cam.position[1], cam.position[2])
      .sub(this.target)
      .multiplyScalar(fit)
      .add(this.target)
    this.camera.position.copy(p)
    this.camera.fov = cam.fov
    this.camera.lookAt(this.target)
    this.camera.updateProjectionMatrix()

    this.key.intensity = 3.1 * look.key
    this.rimCool.intensity = 3.2 * look.rim * (1 + look.blueprint * 0.5)
    this.rimWarm.intensity = 1.5 * look.rim * look.warmth
    this.materials.edges.opacity = 0.85 * look.blueprint
    this.materials.grid.opacity = 0.55 * look.blueprint
    this.materials.edges.visible = look.blueprint > 0.001
    this.materials.grid.visible = look.blueprint > 0.001
    this.scene.environmentIntensity = 0.32 * (0.6 + 0.4 * look.warmth)
    // Technical phase: paint cools towards steel so the edges and structure read first.
    this.materials.paint.color.copy(this.paintBase).lerp(BLUEPRINT_TINT, 0.6 * look.blueprint)
    this.materials.rim.color.copy(this.materials.paint.color)
    this.materials.paintShade.color.copy(this.shadeBase).lerp(BLUEPRINT_TINT, 0.6 * look.blueprint)
    this.bg.copy(BACKGROUND).lerp(BLUEPRINT_BG, look.blueprint)
    ;(this.scene.fog as Fog).color.copy(this.bg)
  }

  private renderIfNeeded() {
    if (this.disposed || !this.dirty || !this.visible || !this.state) return
    this.applyState(this.state)
    this.renderer.render(this.scene, this.camera)
    this.dirty = false
  }

  /** Renders immediately and returns a data URL (studio captures and the image-sequence pipeline). */
  capture(type = 'image/png', quality?: number): string {
    if (this.state) this.applyState(this.state)
    this.renderer.render(this.scene, this.camera)
    return this.canvas.toDataURL(type, quality)
  }

  get modelRoot(): Group {
    return this.model.root
  }

  get cameraObject(): PerspectiveCamera {
    return this.camera
  }

  info(): StudioInfo {
    const i = this.renderer.info
    return {
      triangles: this.model.stats.triangles,
      meshes: this.model.stats.meshes,
      geometries: i.memory.geometries,
      textures: i.memory.textures,
      drawCalls: i.render.calls,
      pixelRatio: this.renderer.getPixelRatio(),
      buildMs: this.buildMs,
    }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost)
    const geometries = new Set<BufferGeometry>()
    const materials = new Set<Material>()
    this.scene.traverse((o: Object3D) => {
      const mesh = o as Mesh
      if (mesh.geometry) geometries.add(mesh.geometry)
      const m = mesh.material
      if (Array.isArray(m)) m.forEach((x) => materials.add(x))
      else if (m) materials.add(m)
    })
    geometries.forEach((g) => g.dispose())
    materials.forEach((m) => m.dispose())
    this.materials.dispose()
    this.envTexture.dispose()
    this.key.shadow.map?.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
