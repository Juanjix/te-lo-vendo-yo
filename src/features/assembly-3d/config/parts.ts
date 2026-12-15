/**
 * Component groups of the procedural backhoe loader and their exploded transforms (RFC-002.2).
 * `pivot` is where the group's origin sits in the assembled machine (metres, Y up, front = +X).
 * Exploded transforms are explicit offsets/rotations applied around that pivot.
 */
export type Vec3 = readonly [number, number, number]

export type Part3DId =
  | 'chassis'
  | 'rearWheelLeft'
  | 'rearWheelRight'
  | 'frontWheelLeft'
  | 'frontWheelRight'
  | 'stabilizers'
  | 'engineHousing'
  | 'cab'
  | 'loaderArms'
  | 'loaderBucket'
  | 'backhoeBoom'
  | 'backhoeStick'
  | 'backhoeBucket'

export type PartRole = 'structure' | 'power'

export interface Part3D {
  readonly id: Part3DId
  readonly label: string
  readonly role: PartRole
  readonly pivot: Vec3
  readonly exploded: { readonly offset: Vec3; readonly rotation: Vec3 }
  /** Timeline window in which the part separates (scene "Deconstrucción"). */
  readonly explode: readonly [number, number]
  /** Timeline window in which it returns (scenes "Estructura" and "Potencia"). */
  readonly assemble: readonly [number, number]
}

export const REAR_AXLE: Vec3 = [-0.85, 0.74, 0]
export const FRONT_AXLE: Vec3 = [1.55, 0.52, 0]
export const REAR_TRACK = 0.94
export const FRONT_TRACK = 0.9

export const PARTS_3D: readonly Part3D[] = [
  {
    id: 'chassis',
    label: 'Chasis',
    role: 'structure',
    pivot: [0, 0, 0],
    exploded: { offset: [0, -0.15, 0], rotation: [0, 0, 0] },
    explode: [1.45, 2.2],
    assemble: [2.3, 2.9],
  },
  {
    id: 'rearWheelLeft',
    label: 'Rueda trasera izquierda',
    role: 'structure',
    pivot: [REAR_AXLE[0], REAR_AXLE[1], REAR_TRACK],
    exploded: { offset: [-0.4, 0.15, 2.1], rotation: [0, 0.5, Math.PI] },
    explode: [1.3, 2.05],
    assemble: [2.5, 3.2],
  },
  {
    id: 'rearWheelRight',
    label: 'Rueda trasera derecha',
    role: 'structure',
    pivot: [REAR_AXLE[0], REAR_AXLE[1], -REAR_TRACK],
    exploded: { offset: [-0.4, 0.15, -2.1], rotation: [0, -0.5, Math.PI] },
    explode: [1.3, 2.05],
    assemble: [2.55, 3.25],
  },
  {
    id: 'frontWheelLeft',
    label: 'Rueda delantera izquierda',
    role: 'structure',
    pivot: [FRONT_AXLE[0], FRONT_AXLE[1], FRONT_TRACK],
    exploded: { offset: [0.5, 0.1, 1.9], rotation: [0, -0.4, -Math.PI] },
    explode: [1.35, 2.1],
    assemble: [2.6, 3.3],
  },
  {
    id: 'frontWheelRight',
    label: 'Rueda delantera derecha',
    role: 'structure',
    pivot: [FRONT_AXLE[0], FRONT_AXLE[1], -FRONT_TRACK],
    exploded: { offset: [0.5, 0.1, -1.9], rotation: [0, 0.4, -Math.PI] },
    explode: [1.35, 2.1],
    assemble: [2.65, 3.35],
  },
  {
    id: 'stabilizers',
    label: 'Estabilizadores',
    role: 'structure',
    pivot: [-1.9, 0.9, 0],
    exploded: { offset: [-0.8, -0.05, 0], rotation: [0, 0, 0.12] },
    explode: [1.4, 2.15],
    assemble: [2.8, 3.4],
  },
  {
    id: 'engineHousing',
    label: 'Motor y capó',
    role: 'power',
    pivot: [1.45, 1.4, 0],
    exploded: { offset: [1.1, 1.6, 0], rotation: [0, 0, -0.12] },
    explode: [1.0, 1.75],
    assemble: [3.4, 4.0],
  },
  {
    id: 'cab',
    label: 'Cabina',
    role: 'power',
    pivot: [-0.4, 2.0, 0],
    exploded: { offset: [0, 2.6, 0], rotation: [0, 0.18, 0] },
    explode: [1.05, 1.8],
    assemble: [3.55, 4.2],
  },
  {
    id: 'loaderArms',
    label: 'Brazos del cargador',
    role: 'power',
    pivot: [0.25, 1.55, 0],
    exploded: { offset: [1.5, 1.1, 0], rotation: [0, 0, -0.22] },
    explode: [1.1, 1.85],
    assemble: [3.75, 4.4],
  },
  {
    id: 'loaderBucket',
    label: 'Pala delantera',
    role: 'power',
    pivot: [2.85, 0.55, 0],
    exploded: { offset: [2.3, -0.1, 0], rotation: [0, 0, 0.45] },
    explode: [1.0, 1.7],
    assemble: [3.95, 4.6],
  },
  {
    id: 'backhoeBoom',
    label: 'Pluma de la retro',
    role: 'power',
    pivot: [-1.85, 1.25, 0],
    exploded: { offset: [-1.2, 1.2, 0], rotation: [0, 0, 0.18] },
    explode: [1.1, 1.85],
    assemble: [3.85, 4.5],
  },
  {
    id: 'backhoeStick',
    label: 'Brazo de la retro',
    role: 'power',
    pivot: [-3.15, 3.05, 0],
    exploded: { offset: [-2.0, 0.6, 0], rotation: [0, 0, -0.3] },
    explode: [1.05, 1.8],
    assemble: [4.05, 4.7],
  },
  {
    id: 'backhoeBucket',
    label: 'Balde de la retro',
    role: 'power',
    pivot: [-3.65, 1.0, 0],
    exploded: { offset: [-2.6, -0.4, 0], rotation: [0, 0, 0.6] },
    explode: [1.0, 1.7],
    assemble: [4.2, 4.8],
  },
]
