/**
 * Procedural, original backhoe loader (RFC-002.2, Strategy A). Generic proportions of the
 * machine class; no manufacturer design, logo or trade dress. Every major component is an
 * independent Group placed at its pivot (see config/parts.ts) so it can be exploded and
 * reassembled without conflicting transforms.
 */
import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  LineSegments,
  Mesh,
  Quaternion,
  Shape,
  TorusGeometry,
  Vector2,
  Vector3,
  type Material,
  type Object3D,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  FRONT_AXLE,
  FRONT_TRACK,
  PARTS_3D,
  REAR_AXLE,
  REAR_TRACK,
  type Part3DId,
  type Vec3,
} from '../config/parts'
import type { MaterialLibrary } from './materials'

type P2 = readonly [number, number]

export interface BackhoeModel {
  root: Group
  parts: Record<Part3DId, Group>
  edgeLines: LineSegments[]
  stats: { meshes: number; triangles: number }
}

/** Builds meshes in machine (world) coordinates and stores them relative to a part pivot. */
class PartBuilder {
  readonly group = new Group()
  constructor(
    id: Part3DId,
    private readonly pivot: Vec3,
  ) {
    this.group.name = id
    this.group.position.set(pivot[0], pivot[1], pivot[2])
    this.group.userData.pivot = pivot
  }

  add(geometry: BufferGeometry, material: Material, at: Vec3 = [0, 0, 0], edges = true): Mesh {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(at[0] - this.pivot[0], at[1] - this.pivot[1], at[2] - this.pivot[2])
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.edges = edges
    this.group.add(mesh)
    return mesh
  }

  /** Box-section member between two side-view points, rounded like folded plate. */
  beam(a: P2, b: P2, height: number, width: number, z: number, material: Material, radius = 0.035) {
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const length = Math.hypot(dx, dy)
    const mesh = this.add(
      new RoundedBoxGeometry(length, height, width, 3, Math.min(radius, height / 2.2)),
      material,
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z],
    )
    mesh.rotation.z = Math.atan2(dy, dx)
    return mesh
  }

  cylinder(a: Vec3, b: Vec3, radius: number, material: Material, segments = 24, edges = true) {
    const va = new Vector3(...a)
    const vb = new Vector3(...b)
    const dir = vb.clone().sub(va)
    const mesh = this.add(
      new CylinderGeometry(radius, radius, dir.length(), segments, 1),
      material,
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      edges,
    )
    mesh.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()))
    return mesh
  }

  /** Simplified hydraulic cylinder: painted barrel, chrome rod, eye ends. */
  hydraulic(
    a: Vec3,
    b: Vec3,
    barrelRadius: number,
    mat: MaterialLibrary,
    barrelMaterial: Material = mat.graphite,
  ) {
    const split: Vec3 = [
      a[0] + (b[0] - a[0]) * 0.58,
      a[1] + (b[1] - a[1]) * 0.58,
      a[2] + (b[2] - a[2]) * 0.58,
    ]
    const rodStart: Vec3 = [
      a[0] + (b[0] - a[0]) * 0.5,
      a[1] + (b[1] - a[1]) * 0.5,
      a[2] + (b[2] - a[2]) * 0.5,
    ]
    this.cylinder(a, split, barrelRadius, barrelMaterial)
    this.cylinder(rodStart, b, barrelRadius * 0.52, mat.chrome, 20, false)
    for (const end of [a, b]) {
      const eye = this.add(
        new TorusGeometry(barrelRadius * 0.9, barrelRadius * 0.35, 10, 20),
        mat.steel,
        end,
        false,
      )
      eye.rotation.set(0, 0, 0)
    }
  }

  /** Side profile extruded across Z, with a bevel that catches light on panel edges. */
  extrude(points: readonly P2[], depth: number, zCenter: number, material: Material, bevel = 0.03) {
    const shape = new Shape(
      points.map(([x, y]) => new Vector2(x - this.pivot[0], y - this.pivot[1])),
    )
    const geometry = new ExtrudeGeometry(shape, {
      depth: depth - bevel * 2,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 16,
    })
    geometry.translate(0, 0, -(depth - bevel * 2) / 2)
    const mesh = new Mesh(geometry, material)
    mesh.position.set(0, 0, zCenter - this.pivot[2])
    mesh.castShadow = mesh.receiveShadow = true
    mesh.userData.edges = true
    this.group.add(mesh)
    return mesh
  }

  /** Arc band (fender) around an axle. */
  arc(
    center: P2,
    outer: number,
    inner: number,
    from: number,
    to: number,
    width: number,
    z: number,
    material: Material,
  ) {
    const shape = new Shape()
    shape.absarc(0, 0, outer, from, to, false)
    shape.absarc(0, 0, inner, to, from, true)
    const geometry = new ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
      curveSegments: 40,
    })
    geometry.translate(0, 0, -width / 2)
    return this.add(geometry, material, [center[0], center[1], z])
  }
}

function tireGeometry(radius: number, width: number): BufferGeometry {
  // Cross-section revolved around the axle: bead → sidewall bulge → rounded shoulder → tread crown.
  const r0 = radius * 0.6
  const pts: Vector2[] = []
  const h = width / 2
  const profile: P2[] = [
    [r0, -h * 0.82],
    [r0 + radius * 0.08, -h * 0.98],
    [radius * 0.82, -h * 1.02],
    [radius * 0.94, -h * 0.94],
    [radius * 0.985, -h * 0.75],
    [radius, -h * 0.45],
    [radius, h * 0.45],
    [radius * 0.985, h * 0.75],
    [radius * 0.94, h * 0.94],
    [radius * 0.82, h * 1.02],
    [r0 + radius * 0.08, h * 0.98],
    [r0, h * 0.82],
  ]
  for (const [r, y] of profile) pts.push(new Vector2(r, y))
  const tire = new LatheGeometry(pts, 72)
  tire.rotateX(Math.PI / 2) // axle along Z
  return tire
}

function treadGeometry(radius: number, width: number, lugs: number): BufferGeometry {
  // Chevron agricultural tread: two staggered rows of angled lugs.
  const parts: BufferGeometry[] = []
  const lugDepth = radius * 0.07
  for (let i = 0; i < lugs; i++) {
    for (const side of [-1, 1]) {
      const angle = (i / lugs) * Math.PI * 2 + (side > 0 ? Math.PI / lugs : 0)
      const lug = new BoxGeometry(lugDepth, radius * 0.12, width * 0.5)
      lug.rotateX(side * 0.55)
      lug.translate(radius + lugDepth * 0.35, 0, side * width * 0.22)
      lug.rotateZ(angle)
      parts.push(lug)
    }
  }
  return mergeGeometries(parts)!
}

function rimGeometry(radius: number, width: number): BufferGeometry {
  const pts: Vector2[] = [
    [0.001, width * 0.18],
    [radius * 0.18, width * 0.2],
    [radius * 0.24, width * 0.12],
    [radius * 0.7, width * 0.05],
    [radius * 0.92, width * 0.22],
    [radius, width * 0.38],
    [radius, -width * 0.38],
    [radius * 0.92, -width * 0.3],
  ].map(([x, y]) => new Vector2(x, y))
  const rim = new LatheGeometry(pts, 48)
  rim.rotateX(Math.PI / 2)
  return rim
}

function buildWheel(
  b: PartBuilder,
  center: Vec3,
  radius: number,
  width: number,
  outward: 1 | -1,
  mat: MaterialLibrary,
) {
  const tire = b.add(tireGeometry(radius, width), mat.rubberSidewall, center)
  tire.userData.edges = false
  b.add(
    treadGeometry(radius * 0.96, width * 0.92, Math.round(radius * 30)),
    mat.rubber,
    center,
    false,
  )
  const rim = b.add(rimGeometry(radius * 0.6, width * 0.9), mat.rim, center, false)
  rim.scale.z = outward
  const disc = b.add(
    new CylinderGeometry(radius * 0.56, radius * 0.56, 0.035, 48),
    mat.paintShade,
    [center[0], center[1], center[2] + outward * width * 0.08],
    false,
  )
  disc.rotation.x = Math.PI / 2
  const dish = b.add(
    new CylinderGeometry(radius * 0.3, radius * 0.4, width * 0.18, 40, 1, true),
    mat.rim,
    [center[0], center[1], center[2] + outward * width * 0.17],
    false,
  )
  dish.rotation.x = (outward * Math.PI) / 2
  // Hub and wheel nuts
  b.cylinder(
    [center[0], center[1], center[2]],
    [center[0], center[1], center[2] + outward * width * 0.32],
    radius * 0.12,
    mat.steel,
    20,
    false,
  )
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const x = center[0] + Math.cos(a) * radius * 0.17
    const y = center[1] + Math.sin(a) * radius * 0.17
    b.cylinder(
      [x, y, center[2] + outward * width * 0.18],
      [x, y, center[2] + outward * width * 0.26],
      radius * 0.022,
      mat.wear,
      8,
      false,
    )
  }
}

function bucketShell(
  b: PartBuilder,
  profile: readonly P2[],
  width: number,
  mat: MaterialLibrary,
  teeth: number,
  toothDir: P2,
) {
  // Side plates
  for (const side of [-1, 1]) b.extrude(profile, 0.05, side * (width / 2 - 0.025), mat.paint, 0.008)
  // Back/bottom wrap: thick strip following the profile except the open mouth (last edge)
  for (let i = 0; i < profile.length - 1; i++) {
    b.beam(
      profile[i]!,
      profile[i + 1]!,
      0.05,
      width - 0.06,
      0,
      i === 0 ? mat.paint : mat.paintShade,
      0.012,
    )
  }
  // Cutting edge and teeth (the mouth is the open edge between the last and the first point)
  const edgeStart = profile[profile.length - 1]!
  b.beam(
    edgeStart,
    [edgeStart[0] + toothDir[0] * 0.04, edgeStart[1] + toothDir[1] * 0.04],
    0.05,
    width,
    0,
    mat.wear,
    0.01,
  )
  for (let i = 0; i < teeth; i++) {
    const z = -width / 2 + (width / teeth) * (i + 0.5)
    const tooth = b.add(
      new BoxGeometry(0.16, 0.05, 0.07),
      mat.wear,
      [edgeStart[0] + toothDir[0] * 0.09, edgeStart[1] + toothDir[1] * 0.09, z],
      false,
    )
    tooth.rotation.z = Math.atan2(toothDir[1], toothDir[0])
  }
}

export function buildBackhoe(mat: MaterialLibrary): BackhoeModel {
  const pivot = (id: Part3DId) => PARTS_3D.find((p) => p.id === id)!.pivot
  const B = (id: Part3DId) => new PartBuilder(id, pivot(id))

  // ---------------------------------------------------------------- chassis (structure)
  const chassis = B('chassis')
  chassis.add(new RoundedBoxGeometry(4.1, 0.36, 0.86, 3, 0.05), mat.graphite, [0.2, 0.72, 0])
  chassis.extrude(
    [
      [-1.25, 0.86],
      [0.55, 0.86],
      [0.62, 1.2],
      [-1.3, 1.2],
    ],
    1.56,
    0,
    mat.paint,
    0.035,
  ) // body under cab
  chassis.extrude(
    [
      [-2.05, 0.6],
      [-1.55, 0.6],
      [-1.45, 1.42],
      [-1.95, 1.5],
      [-2.12, 1.2],
    ],
    1.05,
    0,
    mat.paint,
    0.03,
  ) // rear swing frame
  for (const side of [-1, 1]) {
    chassis.arc(
      [REAR_AXLE[0], REAR_AXLE[1]],
      0.88,
      0.8,
      0.18,
      Math.PI - 0.12,
      0.62,
      side * REAR_TRACK,
      mat.paint,
    )
    chassis.arc(
      [FRONT_AXLE[0], FRONT_AXLE[1]],
      0.64,
      0.59,
      0.35,
      Math.PI - 0.3,
      0.42,
      side * FRONT_TRACK,
      mat.paint,
    )
    chassis.add(new RoundedBoxGeometry(0.34, 0.06, 0.26, 2, 0.02), mat.steel, [
      -0.15,
      0.55 + 0.0,
      side * 0.86,
    ]) // step
    chassis.add(new RoundedBoxGeometry(0.34, 0.06, 0.26, 2, 0.02), mat.steel, [
      0.0,
      0.92,
      side * 0.86,
    ])
  }
  chassis.cylinder(
    [REAR_AXLE[0], REAR_AXLE[1], -REAR_TRACK + 0.2],
    [REAR_AXLE[0], REAR_AXLE[1], REAR_TRACK - 0.2],
    0.1,
    mat.steel,
  )
  chassis.cylinder(
    [FRONT_AXLE[0], FRONT_AXLE[1], -FRONT_TRACK + 0.2],
    [FRONT_AXLE[0], FRONT_AXLE[1], FRONT_TRACK - 0.2],
    0.08,
    mat.steel,
  )
  chassis.add(new RoundedBoxGeometry(0.38, 0.42, 0.7, 2, 0.03), mat.graphite, [0.95, 0.95, 0]) // transmission housing
  chassis.add(new RoundedBoxGeometry(0.5, 0.28, 0.4, 2, 0.03), mat.graphite, [-0.6, 1.02, 0.6]) // toolbox

  // ---------------------------------------------------------------- wheels
  const wheels: Array<[Part3DId, Vec3, number, number, 1 | -1]> = [
    ['rearWheelLeft', pivot('rearWheelLeft'), 0.74, 0.52, 1],
    ['rearWheelRight', pivot('rearWheelRight'), 0.74, 0.52, -1],
    ['frontWheelLeft', pivot('frontWheelLeft'), 0.52, 0.34, 1],
    ['frontWheelRight', pivot('frontWheelRight'), 0.52, 0.34, -1],
  ]
  const wheelGroups = wheels.map(([id, center, r, w, out]) => {
    const b = B(id)
    buildWheel(b, center, r, w, out, mat)
    return b
  })

  // ---------------------------------------------------------------- stabilizers
  const stab = B('stabilizers')
  for (const side of [-1, 1]) {
    const top: Vec3 = [-1.95, 1.15, side * 0.52]
    const foot: Vec3 = [-2.1, 0.16, side * 1.28]
    stab.cylinder(top, foot, 0.075, mat.paint, 6)
    stab.hydraulic([-1.85, 1.35, side * 0.45], [-2.02, 0.55, side * 1.0], 0.05, mat)
    const pad = stab.add(new RoundedBoxGeometry(0.42, 0.06, 0.34, 2, 0.02), mat.steel, [
      foot[0],
      0.05,
      foot[2],
    ])
    pad.rotation.y = side * 0.1
  }

  // ---------------------------------------------------------------- engine housing
  const engine = B('engineHousing')
  engine.extrude(
    [
      [0.55, 1.18],
      [2.3, 1.18],
      [2.42, 1.3],
      [2.38, 1.6],
      [2.2, 1.7],
      [1.2, 1.82],
      [0.55, 1.86],
    ],
    1.0,
    0,
    mat.paint,
    0.08,
  )
  engine.add(new RoundedBoxGeometry(0.08, 0.36, 0.72, 2, 0.015), mat.graphite, [2.4, 1.46, 0])
  for (let i = 0; i < 6; i++)
    engine.add(new BoxGeometry(0.03, 0.02, 0.66), mat.steel, [2.45, 1.33 + i * 0.05, 0], false)
  for (const side of [-1, 1]) {
    engine.cylinder(
      [2.36, 1.6, side * 0.36],
      [2.44, 1.6, side * 0.36],
      0.075,
      mat.chrome,
      24,
      false,
    )
    engine.cylinder([2.44, 1.6, side * 0.36], [2.45, 1.6, side * 0.36], 0.062, mat.lens, 24, false)
    for (let i = 0; i < 5; i++)
      engine.add(
        new BoxGeometry(0.42, 0.02, 0.012),
        mat.graphite,
        [1.55 + 0.0, 1.38 + i * 0.06, side * 0.505],
        false,
      ) // side louvres
  }
  engine.add(new RoundedBoxGeometry(0.32, 0.38, 1.26, 3, 0.05), mat.graphite, [2.6, 0.95, 0]) // front counterweight
  engine.cylinder([1.6, 1.78, -0.22], [1.6, 2.5, -0.22], 0.055, mat.graphite) // exhaust
  engine.cylinder([1.6, 2.5, -0.22], [1.6, 2.56, -0.22], 0.07, mat.steel, 20, false)
  engine.cylinder([1.05, 1.8, 0.24], [1.05, 2.12, 0.24], 0.1, mat.graphite) // air pre-cleaner
  engine.cylinder([1.05, 2.12, 0.24], [1.05, 2.2, 0.24], 0.12, mat.steel, 24, false)

  // ---------------------------------------------------------------- cab
  const cab = B('cab')
  const x0 = -1.22
  const x1 = 0.45
  const zH = 0.7
  cab.add(new RoundedBoxGeometry(1.8, 0.1, 1.5, 2, 0.03), mat.graphite, [-0.4, 1.24, 0])
  for (const x of [x0, x1])
    for (const z of [-zH, zH])
      cab.add(new RoundedBoxGeometry(0.09, 1.68, 0.09, 2, 0.02), mat.graphite, [x, 2.06, z])
  cab.add(new RoundedBoxGeometry(0.06, 1.0, 0.06, 2, 0.015), mat.graphite, [-0.35, 1.9, zH]) // door frame
  cab.add(new RoundedBoxGeometry(2.08, 0.18, 1.66, 4, 0.08), mat.paint, [-0.36, 2.97, 0]) // roof
  cab.add(new RoundedBoxGeometry(0.3, 0.05, 1.5, 2, 0.02), mat.graphite, [0.62, 2.84, 0]) // visor
  cab.add(new RoundedBoxGeometry(1.9, 0.05, 1.52, 2, 0.02), mat.graphite, [-0.38, 2.86, 0])
  const glassHeight = 1.5
  cab.add(
    new BoxGeometry(x1 - x0 - 0.06, glassHeight, 0.012),
    mat.glass,
    [(x0 + x1) / 2, 2.07, zH - 0.02],
    false,
  )
  cab.add(
    new BoxGeometry(x1 - x0 - 0.06, glassHeight, 0.012),
    mat.glass,
    [(x0 + x1) / 2, 2.07, -zH + 0.02],
    false,
  )
  cab.add(
    new BoxGeometry(0.012, glassHeight, 2 * zH - 0.06),
    mat.glass,
    [x1 - 0.02, 2.07, 0],
    false,
  )
  cab.add(
    new BoxGeometry(0.012, glassHeight, 2 * zH - 0.06),
    mat.glass,
    [x0 + 0.02, 2.07, 0],
    false,
  )
  cab.add(new RoundedBoxGeometry(0.5, 0.12, 0.5, 2, 0.04), mat.fabric, [-0.45, 1.62, 0]) // seat
  cab.add(new RoundedBoxGeometry(0.12, 0.6, 0.5, 2, 0.04), mat.fabric, [-0.7, 1.92, 0])
  cab.cylinder([0.05, 1.3, 0], [-0.1, 1.85, 0], 0.03, mat.graphite, 12, false) // steering column
  const wheel = cab.add(new TorusGeometry(0.17, 0.018, 8, 32), mat.graphite, [-0.12, 1.9, 0], false)
  wheel.rotation.y = Math.PI / 2
  wheel.rotation.x = 0.5
  cab.cylinder([-0.95, 3.02, -0.5], [-0.95, 3.12, -0.5], 0.06, mat.amber, 20, false) // beacon
  for (const side of [-1, 1]) {
    cab.cylinder(
      [0.45, 2.55, side * 0.72],
      [0.62, 2.62, side * 0.95],
      0.012,
      mat.graphite,
      8,
      false,
    ) // mirror arm
    cab.add(
      new RoundedBoxGeometry(0.03, 0.22, 0.14, 2, 0.01),
      mat.graphite,
      [0.63, 2.62, side * 0.98],
      false,
    )
    cab.cylinder([-0.3, 1.35, side * 0.74], [-0.3, 2.5, side * 0.74], 0.018, mat.graphite, 8, false) // grab handle
  }

  // ---------------------------------------------------------------- front loader
  const arms = B('loaderArms')
  for (const side of [-1, 1]) {
    const z = side * 0.72
    arms.beam([0.25, 1.55], [1.7, 1.4], 0.2, 0.12, z, mat.paint, 0.03)
    arms.beam([1.7, 1.4], [2.8, 0.62], 0.2, 0.12, z, mat.paint, 0.03)
    arms.add(
      new CylinderGeometry(0.11, 0.11, 0.16, 20),
      mat.steel,
      [0.25, 1.55, z],
      false,
    ).rotation.x = Math.PI / 2
    arms.hydraulic([0.95, 0.88, side * 0.62], [1.72, 1.32, side * 0.66], 0.06, mat)
    arms.hydraulic([1.95, 1.33, side * 0.62], [2.62, 1.02, side * 0.62], 0.045, mat) // tilt cylinder
  }
  arms.cylinder([2.15, 1.05, -0.72], [2.15, 1.05, 0.72], 0.07, mat.paint) // cross tube

  const loaderBucket = B('loaderBucket')
  bucketShell(
    loaderBucket,
    [
      [3.02, 1.08],
      [2.76, 1.02],
      [2.66, 0.62],
      [2.74, 0.16],
      [2.98, 0.03],
      [3.56, 0.04],
    ],
    2.3,
    mat,
    0,
    [1, 0.02],
  )
  loaderBucket.add(new RoundedBoxGeometry(0.22, 0.18, 0.9, 2, 0.03), mat.steel, [2.74, 0.6, 0]) // quick hitch

  // ---------------------------------------------------------------- backhoe
  const boom = B('backhoeBoom')
  boom.beam([-1.85, 1.25], [-2.5, 2.7], 0.34, 0.32, 0, mat.paint, 0.04)
  boom.beam([-2.5, 2.7], [-3.15, 3.05], 0.3, 0.3, 0, mat.paint, 0.04)
  boom.hydraulic([-1.7, 0.86, 0], [-2.32, 2.25, 0], 0.075, mat) // boom cylinder (below)
  boom.hydraulic([-2.25, 2.92, 0], [-3.05, 3.55, 0], 0.065, mat) // crowd cylinder (above)
  boom.add(
    new CylinderGeometry(0.12, 0.12, 0.42, 20),
    mat.steel,
    [-1.85, 1.25, 0],
    false,
  ).rotation.x = Math.PI / 2

  const stick = B('backhoeStick')
  stick.beam([-3.0, 3.5], [-3.15, 3.05], 0.24, 0.22, 0, mat.paint, 0.03)
  stick.beam([-3.15, 3.05], [-3.65, 1.0], 0.26, 0.22, 0, mat.paint, 0.035)
  stick.hydraulic([-3.0, 3.35, 0.0], [-3.42, 1.38, 0], 0.055, mat) // bucket cylinder
  stick.add(
    new CylinderGeometry(0.1, 0.1, 0.36, 20),
    mat.steel,
    [-3.15, 3.05, 0],
    false,
  ).rotation.x = Math.PI / 2

  const hoeBucket = B('backhoeBucket')
  bucketShell(
    hoeBucket,
    [
      [-3.42, 1.04],
      [-3.8, 1.02],
      [-3.92, 0.66],
      [-3.78, 0.32],
      [-3.28, 0.34],
    ],
    0.62,
    mat,
    4,
    [1, 0.08],
  )
  hoeBucket.add(
    new CylinderGeometry(0.08, 0.08, 0.66, 16),
    mat.steel,
    [-3.65, 1.0, 0],
    false,
  ).rotation.x = Math.PI / 2

  // ---------------------------------------------------------------- assemble
  const builders = [
    chassis,
    ...wheelGroups,
    stab,
    engine,
    cab,
    arms,
    loaderBucket,
    boom,
    stick,
    hoeBucket,
  ]
  const root = new Group()
  root.name = 'tlv-backhoe-loader'
  const parts = {} as Record<Part3DId, Group>
  const edgeLines: LineSegments[] = []
  let triangles = 0
  let meshes = 0
  for (const b of builders) {
    root.add(b.group)
    parts[b.group.name as Part3DId] = b.group
    b.group.traverse((o: Object3D) => {
      if (!(o instanceof Mesh)) return
      meshes++
      const g = o.geometry as BufferGeometry
      triangles += (g.index ? g.index.count : g.attributes.position!.count) / 3
      if (o.userData.edges) {
        const lines = new LineSegments(new EdgesGeometry(g, 32), mat.edges)
        lines.userData.blueprint = true
        lines.raycast = () => {}
        o.add(lines)
        edgeLines.push(lines)
      }
    })
  }
  return { root, parts, edgeLines, stats: { meshes, triangles: Math.round(triangles) } }
}
