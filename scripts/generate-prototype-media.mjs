/**
 * Generates the provisional prototype illustrations in public/prototype-media/ (RFC-002.1).
 * Original work created for this project: no third-party media, no licensing restrictions.
 * Every image carries a visible "Ilustración" mark so it can never pass as a photograph,
 * real inventory, real customers or real founder activity.
 *
 * Usage: node scripts/generate-prototype-media.mjs
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const OUT = join(process.cwd(), 'public', 'prototype-media')
// Regenerate only the SVG illustrations; keep rendered assets (assembly/, RFC-002.2).
mkdirSync(OUT, { recursive: true })
for (const entry of readdirSync(OUT)) {
  if (entry !== 'assembly') rmSync(join(OUT, entry), { recursive: true, force: true })
}
mkdirSync(join(OUT, 'slots'), { recursive: true })

const C = {
  sky: '#2A2D30',
  skyHigh: '#202325',
  ridge1: '#33373A',
  ridge2: '#3D4245',
  ridge3: '#4A4F52',
  ground: '#5B5348',
  groundDark: '#463F36',
  dirt: '#6E6252',
  ink: '#141414',
  signal: '#FFC400',
  signalShade: '#D9A300',
  steel: '#8C9196',
  glass: '#9FB3BF',
  light: '#F2F1EE',
  white: '#FFFFFF',
  paperLine: '#D2CFC8',
  muted: '#5C5A55',
  sun: '#E8B04A',
}
const FONT = "'Archivo', 'Arial Narrow', Arial, sans-serif"

const stamp = (x, y, text = 'Ilustración, no es una fotografía', color = C.light, size = 22) =>
  `<g><rect x="${x - 12}" y="${y - size - 8}" width="${text.length * size * 0.52 + 24}" height="${size + 20}" fill="${C.ink}" opacity="0.72"/><text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="600" fill="${color}">${text}</text></g>`

/* --- Antioquia-style mountain backdrop (flat layers, no gradients) --- */
const mountains = (w = 1600) => `
  <rect width="${w}" height="1000" fill="${C.sky}"/>
  <rect width="${w}" height="260" fill="${C.skyHigh}"/>
  <circle cx="${w * 0.78}" cy="300" r="70" fill="${C.sun}" opacity="0.9"/>
  <path d="M0 430 L140 360 L260 400 L420 300 L560 380 L700 320 L860 410 L1000 330 L1160 390 L1320 310 L1480 370 L${w} 330 L${w} 1000 L0 1000Z" fill="${C.ridge1}"/>
  <path d="M0 520 L180 450 L330 500 L520 420 L700 490 L900 430 L1080 500 L1260 440 L1440 490 L${w} 450 L${w} 1000 L0 1000Z" fill="${C.ridge2}"/>
  <path d="M0 610 L220 560 L460 600 L700 550 L960 600 L1220 560 L${w} 600 L${w} 1000 L0 1000Z" fill="${C.ridge3}"/>`

const excavator = (dx = 0, dy = 0, s = 1) => `
  <g transform="translate(${dx} ${dy}) scale(${s})" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
    <rect x="300" y="700" width="700" height="120" rx="60" fill="${C.ink}"/>
    <rect x="322" y="718" width="656" height="84" rx="42" fill="#2B2B29"/>
    ${[390, 470, 550, 630, 710, 790, 870].map((x) => `<circle cx="${x}" cy="760" r="22" fill="${C.steel}"/>`).join('')}
    <circle cx="360" cy="760" r="42" fill="${C.steel}"/><circle cx="940" cy="760" r="42" fill="${C.steel}"/>
    <rect x="440" y="668" width="420" height="34" fill="${C.ink}"/>
    <path d="M296 668 L296 556 Q296 516 336 512 L800 498 L852 560 L852 668 Z" fill="${C.signal}"/>
    <path d="M296 620 L852 620 L852 668 L296 668Z" fill="${C.signalShade}"/>
    ${[350, 380, 410, 440].map((x) => `<line x1="${x}" y1="530" x2="${x}" y2="596" stroke-width="4"/>`).join('')}
    <rect x="700" y="350" width="140" height="212" fill="${C.signal}"/>
    <rect x="716" y="368" width="108" height="104" fill="${C.glass}"/>
    <line x1="770" y1="368" x2="770" y2="472" stroke-width="4"/>
    <path d="M820 560 L1030 250 L1112 266 L880 602 Z" fill="${C.signal}"/>
    <line x1="884" y1="516" x2="1012" y2="330" stroke-width="16" stroke="${C.steel}"/>
    <path d="M1040 252 L1106 234 L1298 560 L1244 586 Z" fill="${C.signal}"/>
    <line x1="1088" y1="218" x2="1190" y2="332" stroke-width="12" stroke="${C.steel}"/>
    <path d="M1236 560 L1342 590 L1332 702 L1240 738 L1198 650 Z" fill="${C.ink}"/>
    ${[0, 1, 2].map((i) => `<path d="M${1246 + i * 30} ${734 - i * 12} l10 26 l12 -30" fill="${C.ink}"/>`).join('')}
    <circle cx="840" cy="560" r="15" fill="${C.light}"/><circle cx="1070" cy="258" r="13" fill="${C.light}"/><circle cx="1262" cy="574" r="13" fill="${C.light}"/>
  </g>`

const pickup = (dx = 0, dy = 0, s = 1) => `
  <g transform="translate(${dx} ${dy}) scale(${s})" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M280 712 L280 560 L720 548 L780 420 Q790 405 810 404 L1010 400 Q1040 400 1060 430 L1130 540 L1320 560 Q1350 566 1352 600 L1352 712 Z" fill="${C.light}"/>
    <path d="M280 640 L1352 640 L1352 712 L280 712Z" fill="#D9D7D1"/>
    <path d="M800 432 L1000 428 L1060 532 L790 538 Z" fill="${C.glass}"/>
    <line x1="930" y1="430" x2="930" y2="536" stroke-width="5"/>
    <line x1="720" y1="548" x2="720" y2="712" stroke-width="4"/>
    <line x1="290" y1="600" x2="720" y2="592" stroke-width="4"/>
    <rect x="1300" y="598" width="44" height="22" fill="${C.signal}"/>
    <rect x="284" y="604" width="20" height="30" fill="#B3261E"/>
    <circle cx="480" cy="712" r="112" fill="${C.ink}" stroke="none"/><circle cx="1160" cy="712" r="112" fill="${C.ink}" stroke="none"/>
    <circle cx="480" cy="712" r="92" fill="#2A2A28"/><circle cx="480" cy="712" r="44" fill="${C.steel}"/>
    <circle cx="1160" cy="712" r="92" fill="#2A2A28"/><circle cx="1160" cy="712" r="44" fill="${C.steel}"/>
  </g>`

const groundMachinery = `
  <path d="M0 800 L1600 780 L1600 1000 L0 1000Z" fill="${C.ground}"/>
  <path d="M1180 820 Q1320 700 1480 800 L1600 810 L1600 900 L1150 900Z" fill="${C.dirt}"/>
  <path d="M0 900 L1600 880 L1600 1000 L0 1000Z" fill="${C.groundDark}"/>`
const groundRoad = `
  <path d="M0 790 L1600 790 L1600 1000 L0 1000Z" fill="#3A3836"/>
  ${[0, 1, 2, 3, 4].map((i) => `<rect x="${60 + i * 340}" y="890" width="200" height="12" fill="${C.signal}"/>`).join('')}
  <path d="M0 790 L1600 790 L1600 812 L0 812Z" fill="#4E4B47"/>`

const svg = (name, viewBox, body, label, stampAt) => {
  const [x, y, w, h] = viewBox.split(' ').map(Number)
  const [sx, sy] = stampAt ?? [x + 28, y + h - 28]
  writeFileSync(
    join(OUT, `${name}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}" role="img" aria-label="${label}">${body}${stamp(sx, sy, undefined, undefined, Math.max(16, Math.round(h * 0.024)))}</svg>`,
  )
}

const machineryScene = `${mountains()}${groundMachinery}${excavator(0, 30)}`
const vehicleScene = `${mountains()}${groundRoad}${pickup(0, 80)}`

// Scenes (hero, categories, gallery covers)
svg(
  'machinery-scene',
  '0 0 1600 1000',
  machineryScene,
  'Ilustración de una excavadora trabajando frente a montañas',
)
svg(
  'vehicle-scene',
  '0 0 1600 1000',
  vehicleScene,
  'Ilustración de una camioneta doble cabina en una carretera de montaña',
)
// Portrait crops for mobile and category panels
svg(
  'machinery-portrait',
  '760 120 760 900',
  machineryScene,
  'Ilustración: brazo de excavadora en primer plano',
)
svg(
  'vehicle-portrait',
  '620 300 760 720',
  vehicleScene,
  'Ilustración: frente de camioneta en carretera',
)

// Gallery framings (like a photo session of the same subject)
svg('machinery-01-side', '0 0 1600 1000', machineryScene, 'Ilustración: excavadora, vista lateral')
svg(
  'machinery-02-undercarriage',
  '240 640 880 550',
  machineryScene,
  'Ilustración: tren de rodaje de la excavadora',
)
svg('machinery-03-cab', '600 280 560 350', machineryScene, 'Ilustración: cabina del operador')
svg('machinery-04-bucket', '980 180 560 350', machineryScene, 'Ilustración: brazo y balde')
svg('vehicle-01-side', '0 0 1600 1000', vehicleScene, 'Ilustración: camioneta, vista lateral')
svg('vehicle-02-cab', '680 400 800 500', vehicleScene, 'Ilustración: cabina de la camioneta')
svg('vehicle-03-wheel', '330 620 480 300', vehicleScene, 'Ilustración: rueda trasera')
svg('vehicle-04-bed', '250 520 640 400', vehicleScene, 'Ilustración: platón de la camioneta')

// Founder placeholder: honest empty frame, no fake portrait.
writeFileSync(
  join(OUT, 'founder-placeholder.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000" role="img" aria-label="Espacio reservado para el retrato del fundador">
  <rect width="800" height="1000" fill="#24272A"/>
  <g fill="none" stroke="#4A4F52" stroke-width="3"><rect x="48" y="48" width="704" height="904"/><circle cx="400" cy="400" r="150"/><path d="M160 952 Q400 560 640 952"/></g>
  <text x="400" y="760" text-anchor="middle" font-family="${FONT}" font-size="34" font-weight="700" fill="${C.light}">Retrato pendiente</text>
  <text x="400" y="806" text-anchor="middle" font-family="${FONT}" font-size="22" fill="#B5B0A6">Se usará solo material autorizado</text>
</svg>`,
)

/* --- Smart Listing: plan-view reference diagrams (where to stand) --- */
const planVehicle = `<rect x="330" y="200" width="340" height="600" rx="70" fill="${C.light}" stroke="${C.ink}" stroke-width="6"/><rect x="360" y="300" width="280" height="150" rx="20" fill="${C.glass}" stroke="${C.ink}" stroke-width="4"/><rect x="360" y="480" width="280" height="270" rx="10" fill="#D9D7D1" stroke="${C.ink}" stroke-width="4"/><text x="500" y="186" text-anchor="middle" font-family="${FONT}" font-size="26" fill="${C.muted}">frente</text>`
const planMachine = `<rect x="300" y="300" width="400" height="420" rx="30" fill="${C.ink}"/><rect x="330" y="340" width="340" height="340" fill="${C.signal}" stroke="${C.ink}" stroke-width="6"/><rect x="560" y="360" width="90" height="120" fill="${C.glass}" stroke="${C.ink}" stroke-width="4"/><path d="M500 340 L500 120 L560 120 L560 340Z" fill="${C.signal}" stroke="${C.ink}" stroke-width="6"/><text x="530" y="100" text-anchor="middle" font-family="${FONT}" font-size="26" fill="${C.muted}">brazo</text>`
const camera = (x, y, angle) =>
  `<g transform="translate(${x} ${y}) rotate(${angle})"><path d="M0 0 L-70 -42 L-70 42Z" fill="${C.signal}" opacity="0.55"/><rect x="-30" y="-22" width="60" height="44" rx="8" fill="${C.ink}"/><circle cx="0" cy="0" r="12" fill="${C.light}"/></g>`
const slot = (id, plan, cam, title) =>
  writeFileSync(
    join(OUT, 'slots', `${id}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000" role="img" aria-label="Guía de encuadre: ${title}"><rect width="1000" height="1000" fill="#F2F1EE"/><g stroke="${C.paperLine}" stroke-width="2">${[200, 400, 600, 800].map((v) => `<line x1="${v}" y1="0" x2="${v}" y2="1000"/><line x1="0" y1="${v}" x2="1000" y2="${v}"/>`).join('')}</g>${plan}${cam}</svg>`,
  )
const detail = (id, text, title, glyph) =>
  writeFileSync(
    join(OUT, 'slots', `${id}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000" role="img" aria-label="Guía de encuadre: ${title}"><rect width="1000" height="1000" fill="#F2F1EE"/>${glyph}<text x="500" y="900" text-anchor="middle" font-family="${FONT}" font-size="44" font-weight="700" fill="${C.ink}">${text}</text></svg>`,
  )
const gauge = `<circle cx="500" cy="440" r="260" fill="${C.ink}"/><circle cx="500" cy="440" r="220" fill="#2B2B29"/>${[
  ...Array(9),
]
  .map((_, i) => {
    const a = ((-210 + i * 30) * Math.PI) / 180
    return `<line x1="${500 + Math.cos(a) * 180}" y1="${440 + Math.sin(a) * 180}" x2="${500 + Math.cos(a) * 210}" y2="${440 + Math.sin(a) * 210}" stroke="${C.light}" stroke-width="8"/>`
  })
  .join(
    '',
  )}<line x1="500" y1="440" x2="640" y2="330" stroke="${C.signal}" stroke-width="14" stroke-linecap="round"/><rect x="400" y="520" width="200" height="60" fill="${C.light}"/><text x="500" y="566" text-anchor="middle" font-family="${FONT}" font-size="40" font-weight="700" fill="${C.ink}">08450</text>`
const seat = `<rect x="330" y="300" width="340" height="260" rx="40" fill="${C.steel}" stroke="${C.ink}" stroke-width="8"/><rect x="300" y="540" width="400" height="140" rx="30" fill="${C.steel}" stroke="${C.ink}" stroke-width="8"/><circle cx="500" cy="230" r="70" fill="none" stroke="${C.ink}" stroke-width="16"/>`
const tire = `<circle cx="500" cy="440" r="280" fill="${C.ink}"/><circle cx="500" cy="440" r="150" fill="${C.steel}"/>${[...Array(12)].map((_, i) => `<rect x="490" y="150" width="20" height="60" fill="#2B2B29" transform="rotate(${i * 30} 500 440)"/>`).join('')}`
const engine = `<rect x="240" y="260" width="520" height="360" rx="20" fill="${C.steel}" stroke="${C.ink}" stroke-width="8"/><rect x="300" y="320" width="160" height="100" fill="${C.ink}"/><rect x="520" y="320" width="180" height="60" rx="30" fill="${C.signal}" stroke="${C.ink}" stroke-width="6"/><path d="M300 500 Q500 430 700 520" fill="none" stroke="${C.ink}" stroke-width="16"/>`
const defect = `<rect x="200" y="260" width="600" height="380" fill="${C.light}" stroke="${C.ink}" stroke-width="8"/><path d="M380 320 L430 420 L400 470 L460 590" fill="none" stroke="${C.ink}" stroke-width="10"/><circle cx="430" cy="450" r="130" fill="none" stroke="#B3261E" stroke-width="14"/>`
const plate = `<rect x="220" y="330" width="560" height="260" rx="12" fill="${C.steel}" stroke="${C.ink}" stroke-width="8"/>${[0, 1, 2].map((i) => `<rect x="270" y="${380 + i * 60}" width="${360 - i * 80}" height="24" fill="${C.ink}"/>`).join('')}<circle cx="250" cy="360" r="10" fill="${C.ink}"/><circle cx="750" cy="560" r="10" fill="${C.ink}"/>`
const hydraulic = `<rect x="200" y="380" width="420" height="80" rx="20" fill="${C.signal}" stroke="${C.ink}" stroke-width="8"/><rect x="600" y="400" width="220" height="40" fill="${C.steel}" stroke="${C.ink}" stroke-width="6"/><path d="M260 380 Q300 240 460 260" fill="none" stroke="${C.ink}" stroke-width="22"/>`
const bucket = `<path d="M300 300 L700 340 L660 620 L360 660 L280 480Z" fill="${C.ink}"/>${[0, 1, 2, 3].map((i) => `<path d="M${370 + i * 80} 660 l20 60 l25 -64" fill="${C.ink}"/>`).join('')}`

// Vehicle slots
slot('vehicle-front-34', planVehicle, camera(180, 150, 35), 'frente en diagonal')
slot('vehicle-left', planVehicle, camera(140, 500, 0), 'lado izquierdo')
slot('vehicle-right', planVehicle, camera(860, 500, 180), 'lado derecho')
slot('vehicle-rear-34', planVehicle, camera(820, 860, 215), 'trasera en diagonal')
detail('vehicle-interior-front', 'Interior delantero', 'interior delantero', seat)
detail('vehicle-interior-rear', 'Asientos traseros', 'interior trasero', seat)
detail('vehicle-dashboard', 'Tablero y kilometraje', 'tablero', gauge)
detail('vehicle-engine', 'Motor (solo si es seguro)', 'motor', engine)
detail('vehicle-defects', 'Defectos visibles', 'defectos', defect)
// Machinery slots
slot('machinery-overall-34', planMachine, camera(150, 160, 40), 'vista general en diagonal')
slot('machinery-side', planMachine, camera(120, 520, 0), 'perfil')
slot('machinery-rear', planMachine, camera(500, 900, 270), 'trasera')
detail('machinery-cab', 'Cabina del operador', 'cabina', seat)
detail('machinery-hour-meter', 'Horómetro', 'horómetro', gauge)
detail('machinery-undercarriage', 'Tren de rodaje o llantas', 'tren de rodaje', tire)
detail('machinery-hydraulics', 'Hidráulico visible, sin riesgo', 'hidráulico', hydraulic)
detail('machinery-attachments', 'Implementos', 'implementos', bucket)
detail('machinery-defects', 'Defectos visibles', 'defectos', defect)
detail('machinery-id-plate', 'Placa de identificación', 'placa de identificación', plate)

// Simulated captured photos with feedback variants (clearly stamped).
const simulated = (name, scene, viewBox, variant) => {
  const [x, y, w, h] = viewBox.split(' ').map(Number)
  const overlay =
    variant === 'dark'
      ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#000" opacity="0.62"/>`
      : ''
  const filter =
    variant === 'blur'
      ? `<defs><filter id="b"><feGaussianBlur stdDeviation="14"/></filter></defs>`
      : ''
  const body =
    variant === 'blur' ? `${filter}<g filter="url(#b)">${scene}</g>` : `${scene}${overlay}`
  writeFileSync(
    join(OUT, `${name}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}" role="img" aria-label="Foto simulada">${body}${stamp(x + 24, y + h - 24, 'Foto simulada', C.light, Math.round(h * 0.06))}</svg>`,
  )
}
simulated('sim-vehicle', vehicleScene, '200 300 1200 750', 'ok')
simulated('sim-vehicle-dark', vehicleScene, '200 300 1200 750', 'dark')
simulated('sim-vehicle-blur', vehicleScene, '200 300 1200 750', 'blur')
simulated('sim-machinery', machineryScene, '200 200 1300 812', 'ok')
simulated('sim-machinery-dark', machineryScene, '200 200 1300 812', 'dark')
simulated('sim-machinery-blur', machineryScene, '200 200 1300 812', 'blur')

console.log('Prototype media written to', OUT)
