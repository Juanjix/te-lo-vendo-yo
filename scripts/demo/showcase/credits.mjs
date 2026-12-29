/**
 * Writes the photo credits of the showcase dataset from media-manifest.json:
 *
 *   node scripts/demo/showcase/credits.mjs [--out evidence/rfc-006.2A/demo-dataset/media-sources.md]
 *
 * CC BY and CC BY-SA require naming the author and the license: this table is that credit.
 */
import { writeFileSync } from 'node:fs'
import { load } from './lib.mjs'

const args = process.argv.slice(2)
const out = args.includes('--out')
  ? args[args.indexOf('--out') + 1]
  : 'evidence/rfc-006.2A/demo-dataset/media-sources.md'
const LICENSES = {
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/',
  'CC BY-SA 2.5': 'https://creativecommons.org/licenses/by-sa/2.5/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
}
const cell = (text) =>
  String(text ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\s+/g, ' ')
    .trim()
const titles = new Map(
  [...load('machinery').assets, ...load('vehicles').assets].map((a) => [a.key, a.title]),
)
const photos = load('media-manifest').photos
const license = (name) => (LICENSES[name] ? `[${name}](${LICENSES[name]})` : cell(name))
const rows = photos.map(
  (p) =>
    `| ${p.id} | ${cell(titles.get(p.asset))} | [${cell(p.title)}](${p.source}) | ${cell(p.author)} | ${license(p.license)} | ${cell(p.changes)} |`,
)
const assets = new Set(photos.map((p) => p.asset)).size
writeFileSync(
  out,
  `# Fuentes de las fotos del dataset de demostración

Todas las fotos son de [Wikimedia Commons](https://commons.wikimedia.org/), con licencias que permiten el uso comercial: CC0, dominio público, CC BY o CC BY-SA. Cada galería es **una sola unidad**: misma persona autora, mismo día y misma máquina o vehículo, revisados a ojo. Las máquinas y vehículos de las fotos **no** están en venta: los datos de cada publicación son ficticios.

- **Crédito:** CC BY y CC BY-SA exigen nombrar a la persona autora y la licencia. Esta tabla es ese crédito. Si las capturas o la demo se muestran fuera del equipo, la tabla las acompaña.
- **Compartir igual (SA):** las fotos modificadas (recorte, desenfoque) siguen bajo la misma licencia que el original.
- **Cambios comunes a todas:** descargadas en 2560 px (o en su tamaño original si es menor), reescaladas a 2400 px como máximo, reescritas sin metadatos (EXIF, GPS) y convertidas a WebP por la app al subirlas.
- **Privacidad:** se revisó cada foto en busca de placas, marcos de placa con nombres de concesionarios, rotulaciones, caras y números de serie. Lo que se encontró quedó fuera del encuadre o desenfocado; el desenfoque cubre la zona entera y se desvanece por fuera de ella, sin bordes duros.
- **Sin enlaces externos:** las fotos se guardan en el almacenamiento de la base, no se sirven desde Commons.
- **Generado** con \`node scripts/demo/showcase/credits.mjs\` a partir de \`scripts/demo/dataset/media-manifest.json\`.

Total: ${photos.length} fotos de ${assets} publicaciones.

| Foto | Publicación | Archivo original | Autor | Licencia | Cambios |
| --- | --- | --- | --- | --- | --- |
${rows.join('\n')}
`,
)
console.log(`Créditos: ${photos.length} fotos en ${out}`)
