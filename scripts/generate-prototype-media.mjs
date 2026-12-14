/**
 * Generates the provisional prototype illustrations in public/prototype-media/.
 * Original work created for this project (no third-party media, no licensing restrictions).
 * Every image carries a visible "ILUSTRACIÓN PROVISIONAL" mark so it can never pass as a photograph.
 *
 * Usage: node scripts/generate-prototype-media.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const OUT = join(process.cwd(), 'public', 'prototype-media')
mkdirSync(OUT, { recursive: true })

const C = {
  paper: '#F3F1EC',
  sunken: '#E7E3D9',
  line: '#CFC9BD',
  ink: '#141414',
  muted: '#5C5A55',
  signal: '#FFC400',
  night: '#141414',
  nightRaised: '#22211F',
  nightLine: '#3A3834',
  onNight: '#F3F1EC',
}
const MONO = "'IBM Plex Mono', ui-monospace, monospace"

function grid(w, h, step, color) {
  let s = ''
  for (let x = step; x < w; x += step)
    s += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${color}" stroke-width="1"/>`
  for (let y = step; y < h; y += step)
    s += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${color}" stroke-width="1"/>`
  return s
}

function mark(x, y, text, color = C.muted, size = 22) {
  return `<text x="${x}" y="${y}" font-family="${MONO}" font-size="${size}" letter-spacing="3" fill="${color}">${text}</text>`
}

const excavator = `
  <g stroke="${C.ink}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
    <line x1="120" y1="822" x2="1480" y2="822" stroke-width="4"/>
    <rect x="300" y="700" width="700" height="120" rx="60" fill="${C.ink}"/>
    <rect x="322" y="718" width="656" height="84" rx="42" fill="${C.sunken}"/>
    ${[380, 460, 540, 620, 700, 780, 860, 920].map((x) => `<circle cx="${x}" cy="760" r="24" fill="${C.paper}"/>`).join('')}
    <circle cx="360" cy="760" r="44" fill="${C.paper}"/><circle cx="940" cy="760" r="44" fill="${C.paper}"/>
    <rect x="440" y="668" width="420" height="34" fill="${C.ink}"/>
    <path d="M300 668 L300 560 Q300 520 340 516 L800 500 L850 560 L850 668 Z" fill="${C.signal}"/>
    <path d="M300 600 L450 600" />
    ${[360, 390, 420].map((x) => `<line x1="${x}" y1="530" x2="${x}" y2="590" stroke-width="4"/>`).join('')}
    <rect x="700" y="352" width="140" height="210" fill="${C.signal}"/>
    <rect x="716" y="370" width="108" height="100" fill="${C.paper}"/>
    <line x1="770" y1="370" x2="770" y2="470" stroke-width="4"/>
    <path d="M820 560 L1030 250 L1110 266 L880 602 Z" fill="${C.signal}"/>
    <line x1="880" y1="520" x2="1010" y2="330" stroke-width="14"/>
    <path d="M1040 252 L1104 236 L1296 560 L1244 584 Z" fill="${C.signal}"/>
    <line x1="1090" y1="220" x2="1190" y2="330" stroke-width="12"/>
    <path d="M1236 560 L1340 590 L1330 700 L1240 736 L1200 650 Z" fill="${C.ink}"/>
    ${[0, 1, 2].map((i) => `<path d="M${1246 + i * 30} ${732 - i * 12} l10 26 l12 -30" fill="${C.ink}"/>`).join('')}
    <circle cx="840" cy="560" r="16" fill="${C.paper}"/><circle cx="1070" cy="258" r="14" fill="${C.paper}"/><circle cx="1262" cy="574" r="14" fill="${C.paper}"/>
  </g>
  <g stroke="${C.muted}" stroke-width="2" fill="none">
    <line x1="300" y1="890" x2="1340" y2="890"/><line x1="300" y1="870" x2="300" y2="910"/><line x1="1340" y1="870" x2="1340" y2="910"/>
    <line x1="1420" y1="250" x2="1420" y2="822"/><line x1="1400" y1="250" x2="1440" y2="250"/><line x1="1400" y1="822" x2="1440" y2="822"/>
  </g>
  ${mark(640, 935, 'REF. A · LONGITUD DE TRANSPORTE')}
  ${mark(1444, 540, 'REF. B', C.muted)}
`

const pickup = `
  <g stroke="${C.ink}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
    <line x1="120" y1="802" x2="1480" y2="802" stroke-width="4"/>
    <path d="M280 712 L280 560 L720 548 L780 420 Q790 405 810 404 L1010 400 Q1040 400 1060 430 L1130 540 L1320 560 Q1350 566 1352 600 L1352 712 Z" fill="${C.paper}"/>
    <path d="M800 432 L1000 428 L1060 532 L790 538 Z" fill="${C.sunken}"/>
    <line x1="930" y1="430" x2="930" y2="536" stroke-width="5"/>
    <line x1="720" y1="548" x2="720" y2="712" stroke-width="4"/>
    <line x1="280" y1="600" x2="720" y2="592" stroke-width="4"/>
    <rect x="1300" y="600" width="40" height="22" fill="${C.signal}"/>
    <circle cx="480" cy="712" r="112" fill="${C.sunken}" stroke="none"/><circle cx="1160" cy="712" r="112" fill="${C.sunken}" stroke="none"/>
    <circle cx="480" cy="712" r="92" fill="${C.ink}"/><circle cx="480" cy="712" r="42" fill="${C.paper}"/>
    <circle cx="1160" cy="712" r="92" fill="${C.ink}"/><circle cx="1160" cy="712" r="42" fill="${C.paper}"/>
  </g>
  <g stroke="${C.muted}" stroke-width="2" fill="none">
    <line x1="280" y1="880" x2="1352" y2="880"/><line x1="280" y1="860" x2="280" y2="900"/><line x1="1352" y1="860" x2="1352" y2="900"/>
  </g>
  ${mark(660, 925, 'REF. A · LARGO TOTAL')}
`

function sheet(name, viewBox, body, label) {
  const [, , w, h] = viewBox.split(' ').map(Number)
  const [vx, vy] = viewBox.split(' ').map(Number)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}" role="img" aria-label="${label}">
  <rect x="${vx}" y="${vy}" width="${w}" height="${h}" fill="${C.paper}"/>
  <g>${grid(1600, 1000, 50, C.line)}</g>
  ${body}
  <rect x="${vx}" y="${vy}" width="${w}" height="${Math.round(h * 0.07)}" fill="${C.ink}"/>
  ${mark(vx + 24, vy + Math.round(h * 0.07 * 0.66), 'ILUSTRACIÓN PROVISIONAL · NO ES UNA FOTOGRAFÍA', C.onNight, Math.max(14, Math.round(h * 0.028)))}
</svg>`
  writeFileSync(join(OUT, `${name}.svg`), svg)
}

// Machinery gallery: one master drawing, several framings (like a photo session).
sheet(
  'machinery-01-side',
  '0 0 1600 1000',
  excavator,
  'Ilustración provisional de una excavadora sobre orugas, vista lateral',
)
sheet(
  'machinery-02-undercarriage',
  '240 620 800 500',
  excavator,
  'Ilustración provisional: detalle del tren de rodaje',
)
sheet(
  'machinery-03-cab',
  '620 300 400 250',
  excavator,
  'Ilustración provisional: detalle de la cabina',
)
sheet(
  'machinery-04-bucket',
  '1000 200 480 300',
  excavator,
  'Ilustración provisional: detalle del brazo y el balde',
)

sheet(
  'vehicle-01-side',
  '0 0 1600 1000',
  pickup,
  'Ilustración provisional de una camioneta doble cabina, vista lateral',
)
sheet('vehicle-02-cab', '700 360 720 450', pickup, 'Ilustración provisional: detalle de la cabina')
sheet(
  'vehicle-03-wheel',
  '340 560 320 200',
  pickup,
  'Ilustración provisional: detalle de la rueda trasera',
)

// Hero: cinematic letterboxed frame (Dirección B), night palette.
writeFileSync(
  join(OUT, 'hero-frame.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900" role="img" aria-label="Marcador de video: material audiovisual pendiente">
  <rect width="1600" height="900" fill="${C.nightRaised}"/>
  <rect y="560" width="1600" height="340" fill="${C.night}"/>
  <g fill="#2E2C29">
    <path d="M520 560 L520 470 Q520 440 550 438 L800 428 L840 476 L840 560 Z"/>
    <rect x="720" y="300" width="120" height="180"/>
    <path d="M820 470 L1010 210 L1080 226 L870 510 Z"/>
    <path d="M1020 214 L1078 200 L1250 470 L1204 492 Z"/>
    <path d="M1196 470 L1290 496 L1282 590 L1200 620 L1166 548 Z"/>
    <rect x="500" y="560" width="520" height="90" rx="45"/>
  </g>
  <rect x="734" y="318" width="92" height="80" fill="${C.signal}" opacity="0.85"/>
  <rect width="1600" height="90" fill="#000"/><rect y="810" width="1600" height="90" fill="#000"/>
  ${mark(48, 60, 'MARCADOR DE VIDEO · MATERIAL AUDIOVISUAL PENDIENTE', C.onNight, 24)}
  ${mark(1290, 862, 'TC 00:00:12:08', '#B5B0A6', 24)}
  ${mark(48, 862, 'TLV · TOMA 01 · ILUSTRACIÓN', '#B5B0A6', 24)}
</svg>`,
)

// Founder portrait placeholder (documented: no authorised material yet, D-OPS-04).
writeFileSync(
  join(OUT, 'founder-placeholder.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000" role="img" aria-label="Espacio reservado para el retrato del fundador">
  <rect width="800" height="1000" fill="${C.nightRaised}"/>
  <g stroke="${C.nightLine}" stroke-width="3" fill="none">
    <rect x="40" y="40" width="720" height="920"/>
    <line x1="40" y1="40" x2="760" y2="960"/><line x1="760" y1="40" x2="40" y2="960"/>
  </g>
  <rect x="200" y="440" width="400" height="120" fill="${C.nightRaised}"/>
  ${mark(232, 492, 'RETRATO PENDIENTE', C.onNight, 28)}
  ${mark(232, 532, 'MATERIAL AUTORIZADO · D-OPS-04', '#B5B0A6', 18)}
</svg>`,
)

console.log('Prototype media written to', OUT)
