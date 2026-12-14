/**
 * SYNTHETIC prototype fixtures. None of these assets exists. Brand and model names are invented
 * on purpose so no fictional listing can be mistaken for real inventory.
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
  specs: [
    { label: 'Categoría', value: 'Excavadoras sobre orugas' },
    { label: 'Peso operativo', value: '20.100 kg' },
    { label: 'Capacidad del balde', value: '0,9 m³' },
    { label: 'Ancho de zapatas', value: '600 mm' },
    { label: 'Cabina', value: 'Cerrada, con aire acondicionado' },
    { label: 'Tren de rodaje', value: 'Desgaste estimado 40 %', pendingVerification: true },
    {
      label: 'Historial de mantenimiento',
      value: 'Registros por revisar',
      pendingVerification: true,
    },
    { label: 'Documentación', value: 'Aportada por el propietario', pendingVerification: true },
  ],
  description:
    'Ficha de ejemplo para validar el diseño. Describe cómo presentaríamos una excavadora real: estado general, uso reciente, mantenimiento documentado y lo que el comprador debería revisar en una visita. Los datos marcados «por verificar» los confirma el equipo antes de publicar.',
  media: [
    {
      src: `${M}/machinery-01-side.svg`,
      alt: 'Ilustración: excavadora sobre orugas, vista lateral completa',
      width: 1600,
      height: 1000,
      caption: 'Vista lateral',
    },
    {
      src: `${M}/machinery-02-undercarriage.svg`,
      alt: 'Ilustración: detalle del tren de rodaje',
      width: 800,
      height: 500,
      caption: 'Tren de rodaje',
    },
    {
      src: `${M}/machinery-03-cab.svg`,
      alt: 'Ilustración: detalle de la cabina',
      width: 400,
      height: 250,
      caption: 'Cabina',
    },
    {
      src: `${M}/machinery-04-bucket.svg`,
      alt: 'Ilustración: detalle del brazo y el balde',
      width: 480,
      height: 300,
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
  location: { city: 'Bogotá', department: 'Cundinamarca' },
  usage: { kind: 'mileage', value: 68_000 },
  specs: [
    { label: 'Tipo', value: 'Camioneta' },
    { label: 'Transmisión', value: 'Manual' },
    { label: 'Combustible', value: 'Diésel' },
    { label: 'Motor', value: '2,4 L' },
    { label: 'Tracción', value: '4x4' },
    { label: 'Documentación', value: 'Aportada por el propietario', pendingVerification: true },
  ],
  description:
    'Ficha de ejemplo de un vehículo reservado. En una publicación real, un vehículo reservado permite anotarse en espera por si la operación no se concreta.',
  media: [
    {
      src: `${M}/vehicle-01-side.svg`,
      alt: 'Ilustración: camioneta doble cabina, vista lateral',
      width: 1600,
      height: 1000,
      caption: 'Vista lateral',
    },
    {
      src: `${M}/vehicle-02-cab.svg`,
      alt: 'Ilustración: detalle de la cabina',
      width: 720,
      height: 450,
      caption: 'Cabina',
    },
    {
      src: `${M}/vehicle-03-wheel.svg`,
      alt: 'Ilustración: detalle de la rueda trasera',
      width: 320,
      height: 200,
      caption: 'Rueda trasera',
    },
  ],
}

/**
 * Hostile text fixture used by the escaping test. Text must render literally and never execute.
 * Also guards against the V5 double-escaping defect (D3).
 */
export const exampleEscaping: AssetPreview = {
  ...exampleMachinery,
  referenceCode: 'EJEMPLO-ESC-01',
  title: 'Prueba de escape: <script>alert("x")</script> & "comillas"',
  brand: 'Marca <b>A</b> & Hijos',
  description:
    'Motor & bomba revisados <img src=x onerror="alert(1)"> — el texto debe verse tal cual.',
  specs: [{ label: 'Nota <i>', value: '50% & más "texto"' }],
}

export function getExampleAsset(kind: string | undefined, caseName?: string): AssetPreview {
  if (caseName === 'escape') return exampleEscaping
  return kind === 'vehiculo' ? exampleVehicle : exampleMachinery
}
