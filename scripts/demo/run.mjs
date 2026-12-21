/**
 * The demo of RFC-005.1 on the real app (docs/operations/demo-guide.md).
 *
 *   node scripts/demo/run.mjs prepare            only publishes the vehicle; the rest is done live
 *   node scripts/demo/run.mjs all                also plays the three flows
 *   node scripts/demo/run.mjs sell review ...    single acts, in this order:
 *                                                sell, review, correct, approve, buy, followUp
 *   --film <folder>    records each act (needs ffmpeg)     --shots <folder>   reviewed screens
 */
import * as flows from './flows.mjs'
import { opened } from './stage.mjs'
import { assertDemoTarget } from './target.mjs'

const ORDER = ['prepare', 'sell', 'review', 'correct', 'approve', 'buy', 'followUp']
const args = process.argv.slice(2)
const option = (name) => {
  const at = args.indexOf(name)
  return at < 0 ? undefined : args.splice(at, 2)[1]
}
const options = { film: option('--film'), shots: option('--shots') }
const acts = args.includes('all') ? ORDER : args
if (!acts.length || acts.some((a) => !ORDER.includes(a))) {
  console.error(
    `Uso: run.mjs prepare | all | ${ORDER.slice(1).join(' | ')} [--film carpeta] [--shots carpeta]`,
  )
  process.exit(1)
}
await assertDemoTarget()
for (const act of acts) {
  console.log(`· ${act}`)
  try {
    await flows[act](options)
  } catch (error) {
    const last = opened.at(-1)
    await last?.screenshot({ path: 'test-results/demo-error.png' }).catch(() => null)
    console.error(`Falló «${act}» en ${last?.url()}. Captura: test-results/demo-error.png`)
    console.error(String(error.message ?? error))
    process.exit(1)
  }
}
console.log('Listo.')
process.exit(0)
