/**
 * Local proxy between the app and the local Supabase, for tests: it forwards everything and, on
 * demand, loses the answer of one operation AFTER the database did it, or delays or breaks the reads
 * that come next. Every rule is tied to an id (`contains`), so suites in parallel do not affect each
 * other. It also keeps the duration of each request, to tell the database apart from the interface.
 *
 *   POST /__rules  { on: 'rpc/correct_sale', contains: '<uuid>', answer?: 'lose',
 *                    reads?: { delay?: ms, fail?: true, times?: n } }
 *   DELETE /__rules?contains=<uuid>      GET /__log?since=<ms>
 */
import http from 'node:http'

const PORT = Number(process.env.FAULT_PORT ?? 54398)
const UPSTREAM = new URL(process.env.UPSTREAM ?? 'http://127.0.0.1:54321')
if (!['127.0.0.1', 'localhost'].includes(UPSTREAM.hostname)) throw new Error('Local Supabase only.')
const agent = new http.Agent({ keepAlive: true })
let rules = []
const log = []
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const read = async (stream) => {
  const parts = []
  for await (const part of stream) parts.push(part)
  return Buffer.concat(parts)
}
const forward = (request, body) =>
  new Promise((resolve, reject) => {
    const upstream = http.request(
      {
        host: UPSTREAM.hostname,
        port: UPSTREAM.port,
        path: request.url,
        method: request.method,
        headers: request.headers,
        agent,
      },
      resolve,
    )
    upstream.on('error', reject)
    upstream.end(body)
  })

http
  .createServer(async (request, response) => {
    const url = new URL(request.url, 'http://proxy')
    const json = (data) =>
      response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(data))
    if (url.pathname === '/__health') return json({ ok: true })
    if (url.pathname === '/__log')
      return json(log.filter((l) => l.at >= Number(url.searchParams.get('since') ?? 0)))
    if (url.pathname === '/__rules') {
      if (request.method === 'POST')
        rules.push({ ...JSON.parse(await read(request)), armed: false })
      else rules = rules.filter((r) => r.contains !== url.searchParams.get('contains'))
      return json(rules)
    }

    const at = Date.now()
    try {
      const body = await read(request)
      const target = `${request.url} ${url.pathname.startsWith('/rest/') ? body : ''}`
      const rule = rules.find((r) => target.includes(r.contains))
      const operation = rule && url.pathname.endsWith(`/${rule.on}`)
      if (rule?.armed && rule.reads && !operation && (rule.reads.times ?? 1e9) > 0) {
        if (rule.reads.times) rule.reads.times--
        if (rule.reads.delay) await wait(rule.reads.delay)
        if (rule.reads.fail) return response.writeHead(503).end('no upstream')
      }
      const upstream = await forward(request, body)
      const answer = url.pathname.startsWith('/storage/') ? null : await read(upstream)
      log.push({
        at,
        ms: Date.now() - at,
        method: request.method,
        path: url.pathname,
        status: upstream.statusCode,
      })
      // What the database itself takes, without any rule: evidence when a test waits too long.
      if (Date.now() - at > 1000 && !rule)
        console.log(
          `${new Date(at).toISOString()} slow ${Date.now() - at} ms ${request.method} ${url.pathname}`,
        )
      if (log.length > 5000) log.splice(0, 1000)
      if (operation) {
        rule.armed = true
        if (rule.answer === 'lose') {
          rule.answer = 'given'
          return request.socket.destroy()
        }
      }
      response.writeHead(upstream.statusCode, upstream.headers)
      if (answer) response.end(answer)
      else upstream.pipe(response)
    } catch {
      response.destroy()
    }
  })
  .listen(PORT, '127.0.0.1', () => console.log(`fault proxy: ${PORT} → ${UPSTREAM.origin}`))
