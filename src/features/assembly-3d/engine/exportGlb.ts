/**
 * Exports the procedural machine, the camera and the whole assembly timeline as an animated GLB.
 * Consumed by scripts/render-sequence.py (Blender/Cycles), so the offline render uses exactly the
 * same geometry, pivots and choreography as the real-time scene.
 */
import {
  AnimationClip,
  Euler,
  Group,
  type Object3D,
  PerspectiveCamera,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
  VectorKeyframeTrack,
} from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { PARTS_3D } from '../config/parts'
import { stateAt, TIMELINE_END } from '../config/timeline'
import type { StudioScene } from './StudioScene'

export async function exportAssemblyGlb(
  studio: StudioScene,
  fps: number,
): Promise<{ base64: string; look: unknown[] }> {
  const root = studio.modelRoot.clone(true)
  // Blueprint edge lines are a real-time effect; the offline render uses lighting instead.
  const lines: Array<{ parent: Object3D; obj: Object3D }> = []
  root.traverse((o) => {
    if (o.userData.blueprint && o.parent) lines.push({ parent: o.parent, obj: o })
  })
  lines.forEach(({ parent, obj }) => parent.remove(obj))

  const camera = new PerspectiveCamera(30, 16 / 9, 0.1, 120)
  camera.name = 'tlv-camera'
  const scene = new Group()
  scene.name = 'tlv-assembly'
  scene.add(root, camera)

  const frames = Math.round(TIMELINE_END * fps)
  const times: number[] = []
  const tracks: Array<VectorKeyframeTrack | QuaternionKeyframeTrack> = []
  const partPos: Record<string, number[]> = {}
  const partRot: Record<string, number[]> = {}
  const camPos: number[] = []
  const camRot: number[] = []
  const look: unknown[] = []
  const q = new Quaternion()
  for (let f = 0; f <= frames; f++) {
    const t = (f / frames) * TIMELINE_END
    times.push(f / fps)
    const s = stateAt(t)
    for (const part of PARTS_3D) {
      const pose = s.parts[part.id]
      ;(partPos[part.id] ??= []).push(
        part.pivot[0] + pose.position[0],
        part.pivot[1] + pose.position[1],
        part.pivot[2] + pose.position[2],
      )
      q.setFromEuler(new Euler(pose.rotation[0], pose.rotation[1], pose.rotation[2]))
      ;(partRot[part.id] ??= []).push(q.x, q.y, q.z, q.w)
    }
    camera.position.set(...s.camera.position)
    camera.lookAt(new Vector3(...s.camera.target))
    camPos.push(camera.position.x, camera.position.y, camera.position.z)
    camRot.push(camera.quaternion.x, camera.quaternion.y, camera.quaternion.z, camera.quaternion.w)
    const spread = Math.max(...PARTS_3D.map((part) => s.parts[part.id].separation))
    look.push({ frame: f, fov: s.camera.fov, spread: Math.round(spread * 1000) / 1000, ...s.look })
  }
  for (const part of PARTS_3D) {
    tracks.push(new VectorKeyframeTrack(`${part.id}.position`, times, partPos[part.id]!))
    tracks.push(new QuaternionKeyframeTrack(`${part.id}.quaternion`, times, partRot[part.id]!))
  }
  tracks.push(new VectorKeyframeTrack('tlv-camera.position', times, camPos))
  tracks.push(new QuaternionKeyframeTrack('tlv-camera.quaternion', times, camRot))
  const clip = new AnimationClip('assembly', -1, tracks)

  const exporter = new GLTFExporter()
  const result = await exporter.parseAsync(scene, { binary: true, animations: [clip] })
  const bytes = new Uint8Array(result as ArrayBuffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  void studio
  return { base64: btoa(binary), look }
}
