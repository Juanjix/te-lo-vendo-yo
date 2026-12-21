/**
 * Local HTTPS in front of the app, only for the WebKit projects. The CSP carries
 * `upgrade-insecure-requests`; WebKit applies it to http://localhost too, so no asset loads without
 * TLS. The policy stays as it is in production and the tests adapt to it, not the other way round.
 * Self-signed certificate, created on each run in a temporary folder.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { request } from 'node:http'
import { createServer } from 'node:https'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const port = Number(process.env.PROXY_PORT)
const upstream = Number(process.env.UPSTREAM_PORT)
const folder = mkdtempSync(join(tmpdir(), 'tlv-e2e-tls-'))
const [key, cert] = [join(folder, 'key.pem'), join(folder, 'cert.pem')]
execFileSync(
  'openssl',
  ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost'].concat([
    '-addext',
    'subjectAltName=DNS:localhost',
    '-keyout',
    key,
    '-out',
    cert,
  ]),
  { stdio: 'ignore' },
)
const tls = { key: readFileSync(key), cert: readFileSync(cert) }
rmSync(folder, { recursive: true, force: true })

createServer(tls, (incoming, outgoing) => {
  const forward = request(
    {
      host: '127.0.0.1',
      port: upstream,
      method: incoming.method,
      path: incoming.url,
      headers: { ...incoming.headers, 'x-forwarded-proto': 'https' },
    },
    (response) => {
      outgoing.writeHead(response.statusCode ?? 502, response.headers)
      response.pipe(outgoing)
    },
  )
  forward.on('error', () => outgoing.writeHead(502).end())
  incoming.pipe(forward)
}).listen(port, 'localhost')
