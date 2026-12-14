/**
 * SYNTHETIC prototype fixtures. None of these assets exists. Brand and model names are invented
 * on purpose so no fictional listing can be mistaken for real inventory. Images are original
 * illustrations stamped "Ilustración".
 */
import type { AssetPreview } from './types'

const M = '/prototype-media'

export const exampleMachinery: AssetPreview = {
  isExample: true,
  kind: 'machinery',
  referenceCode: 'EJEMPLO-MAQ-01',
  title: 'Excavadora sobre orugas de 20 toneladas',
  brand: 'Marca de ejemplo',
  model: 'EX-20',
  year: 2016,
  priceCop: 385_000_000,
  availability: 'available',
  location: { city: 'Rionegro', department: 'Antioquia' },
  usage: { kind: 'hours', value: 8_450 },
  highlights: ['Cabina cerrada con aire', 'Balde de 0,9 m³', 'Trabajando hasta el mes pasado'],
  specs: [
    { label: 'Categoría', value: 'Excavadoras sobre orugas' },
    { label: 'Peso operativo', value: '20.100 kg' },
    { label: 'Capacidad del balde', value: '0,9 m³' },
    { label: 'Ancho de zapatas', value: '600 mm' },
    { label: 'Cabina', value: 'Cerrada, con aire acondicionado' },
    { label: 'Tren de rodaje', value: 'Desgaste estimado 40 %', pendingVerification: true },
    { label: 'Documentación', value: 'Aportada por el propietario', pendingVerification: true },
  ],
  condition: {
    general: 'Buena. Operativa y trabajando hasta el mes pasado.',
    maintenance:
      'Cambios de aceite y filtros con registro en taller; último servicio a las 8.200 h.',
    knownDefects: [
      'Fisura reparada en el balde (soldadura visible).',
      'Asiento del operador con desgaste.',
    ],
  },
  description:
    'Ficha de ejemplo para validar el diseño. Así presentaríamos una excavadora real: cómo está, cómo se mantuvo y qué conviene revisar en la visita. Los datos marcados «por verificar» los confirma el equipo antes de publicar.',
  media: [
    {
      src: `${M}/machinery-01-side.svg`,
      alt: 'Ilustración: excavadora, vista lateral completa',
      width: 1600,
      height: 1000,
      caption: 'Vista lateral',
    },
    {
      src: `${M}/machinery-03-cab.svg`,
      alt: 'Ilustración: cabina del operador',
      width: 560,
      height: 350,
      caption: 'Cabina',
    },
    {
      src: `${M}/machinery-02-undercarriage.svg`,
      alt: 'Ilustración: tren de rodaje',
      width: 880,
      height: 550,
      caption: 'Tren de rodaje',
    },
    {
      src: `${M}/machinery-04-bucket.svg`,
      alt: 'Ilustración: brazo y balde',
      width: 560,
      height: 350,
      caption: 'Brazo y balde',
    },
  ],
}

export const exampleVehicle: AssetPreview = {
  isExample: true,
  kind: 'vehicle',
  referenceCode: 'EJEMPLO-VEH-01',
  title: 'Camioneta doble cabina 4x4',
  brand: 'Marca de ejemplo',
  model: 'DC-4',
  year: 2020,
  priceCop: 142_000_000,
  availability: 'reserved',
  location: { city: 'Bogotá', department: 'Bogotá D. C.' },
  usage: { kind: 'mileage', value: 68_000 },
  highlights: ['Diésel 2,4 L', 'Tracción 4x4', 'Un solo dueño'],
  specs: [
    { label: 'Tipo', value: 'Camioneta' },
    { label: 'Transmisión', value: 'Manual' },
    { label: 'Combustible', value: 'Diésel' },
    { label: 'Motor', value: '2,4 L' },
    { label: 'Tracción', value: '4x4' },
    { label: 'Documentación', value: 'Aportada por el propietario', pendingVerification: true },
  ],
  condition: {
    general: 'Muy buena. Uso urbano y en carretera.',
    maintenance: 'Mantenimientos en concesionario hasta los 60.000 km.',
    knownDefects: ['Rayón en la puerta trasera derecha.'],
  },
  description:
    'Ficha de ejemplo de un vehículo reservado. En una publicación real, mientras está reservado podés anotarte por si la operación no se concreta.',
  media: [
    {
      src: `${M}/vehicle-01-side.svg`,
      alt: 'Ilustración: camioneta, vista lateral',
      width: 1600,
      height: 1000,
      caption: 'Vista lateral',
    },
    {
      src: `${M}/vehicle-02-cab.svg`,
      alt: 'Ilustración: cabina de la camioneta',
      width: 800,
      height: 500,
      caption: 'Cabina',
    },
    {
      src: `${M}/vehicle-04-bed.svg`,
      alt: 'Ilustración: platón de la camioneta',
      width: 640,
      height: 400,
      caption: 'Platón',
    },
    {
      src: `${M}/vehicle-03-wheel.svg`,
      alt: 'Ilustración: rueda trasera',
      width: 480,
      height: 300,
      caption: 'Rueda trasera',
    },
  ],
}

/** Hostile text fixture for the escaping test (also guards V5 defect D3). */
export const exampleEscaping: AssetPreview = {
  ...exampleMachinery,
  referenceCode: 'EJEMPLO-ESC-01',
  title: 'Prueba de escape: <script>alert("x")</script> & "comillas"',
  brand: 'Marca <b>A</b> & Hijos',
  description:
    'Motor & bomba revisados <img src=x onerror="alert(1)"> — el texto debe verse tal cual.',
  specs: [{ label: 'Nota <i>', value: '50% & más "texto"' }],
  condition: { general: '<b>Buena</b>', maintenance: '&', knownDefects: ['<script>x</script>'] },
}

export function getExampleAsset(kind: string | undefined, caseName?: string): AssetPreview {
  if (caseName === 'escape') return exampleEscaping
  return kind === 'vehiculo' ? exampleVehicle : exampleMachinery
}
