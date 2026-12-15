/**
 * "The Assembly" storyboard (RFC-002.1 Addendum 002 §5). The assembly is a metaphor for how a
 * listing is built: pieces of information come together into a presentation buyers trust.
 * Timeline units are abstract (0–6); ScrollTrigger maps them onto the scroll distance.
 */
export const TIMELINE_END = 6

export interface Scene {
  readonly id: 'comienzo' | 'estructura' | 'potencia' | 'resultado' | 'oportunidad'
  readonly label: string
  readonly at: number
  readonly title: string
  readonly text: string
}

export const SCENES: readonly Scene[] = [
  {
    id: 'comienzo',
    label: 'El comienzo',
    at: 0,
    title: 'Toda venta empieza por las piezas.',
    text: 'Datos, estado, documentos y fotos. Antes de publicar juntamos lo que un comprador necesita saber.',
  },
  {
    id: 'estructura',
    label: 'La estructura',
    at: 1,
    title: 'Primero, lo que sostiene todo.',
    text: 'Marca, modelo, año y horas de trabajo, revisados por el equipo. La base de una negociación seria.',
  },
  {
    id: 'potencia',
    label: 'La potencia',
    at: 2.4,
    title: 'Después, lo que la hace valiosa.',
    text: 'Mantenimiento, defectos conocidos y las fotos que importan: tren de rodaje, hidráulicos, cabina.',
  },
  {
    id: 'resultado',
    label: 'El resultado',
    at: 4,
    title: 'Una máquina presentada como se merece.',
    text: 'Una ficha completa y honesta, lista para los compradores correctos.',
  },
  {
    id: 'oportunidad',
    label: 'La oportunidad',
    at: 5.2,
    title: '¿Tenés una máquina para vender?',
    text: 'Contanos qué tenés. Lo preparamos con vos y lo llevamos a quienes la están buscando.',
  },
] as const

/** Index of the scene active at a timeline time. */
export function sceneAt(time: number): number {
  let index = 0
  SCENES.forEach((scene, i) => {
    if (time >= scene.at - 1e-9) index = i
  })
  return index
}
