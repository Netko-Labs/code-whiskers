import * as net from 'node:net'
import * as path from 'node:path'
import { pipeline } from 'node:stream'
import { runQuiet } from './shell'
import type { Outside, Sent } from './types'

/** TEST-NET-3: a public address to whoever checks it, and nobody's. */
const HOST = '203.0.113.10'
const HERE = { hostname: '127.0.0.1', port: 0 }
/**
 * On a curve: a busy machine can take ten seconds and more to find the primes of an RSA key. By its
 * name: the openssl of a Mac writes a curve out in full, which Bun does not read.
 */
const CURVE = ['ec_paramgen_curve:prime256v1', 'ec_param_enc:named_curve']
const KEY = ['-newkey', 'ec', ...CURVE.flatMap((option) => ['-pkeyopt', option])]

/** Vouches for itself, for a day, and goes with the folder. */
async function makeCertificate(folder: string): Promise<{ cert: string; key: string }> {
  const cert = path.join(folder, 'outside.pem')
  const key = path.join(folder, 'outside.key')
  const kind = ['-x509', '-days', '1', '-nodes', ...KEY]
  const names = ['-subj', `/CN=${HOST}`, '-addext', `subjectAltName=IP:${HOST}`]
  await runQuiet(['openssl', 'req', ...kind, ...names, '-keyout', key, '-out', cert]).catch(
    (error: Error) => {
      throw new Error(`openssl made no certificate (${error.message})`)
    },
  )
  return { cert, key }
}

/** Leads to the one host there is, as a company's proxy leads to the internet. */
function makeProxy({ hostname, port }: URL): net.Server {
  return net.createServer((app) => {
    app.on('error', () => app.destroy())
    app.once('data', (request) => {
      if (!request.toString().startsWith(`CONNECT ${HOST}:443 `)) {
        app.end('HTTP/1.1 502 Nobody there\r\n\r\n')
        return
      }
      const host = net.connect(Number(port), hostname, () => {
        app.write('HTTP/1.1 200 Connection established\r\n\r\n')
      })
      pipeline(app, host, app, () => undefined)
    })
  })
}

/**
 * The internet as the apps of a smoke find it: one host, which keeps what it is sent. Two settings
 * lead them here, so nothing in them has to know, and nothing they say leaves this machine.
 */
export async function openOutside(folder: string): Promise<Outside> {
  const { cert, key } = await makeCertificate(folder)
  const sent: Sent[] = []
  const host = Bun.serve({
    ...HERE,
    tls: { cert: Bun.file(cert), key: Bun.file(key) },
    fetch: async (request) => {
      sent.push({ method: request.method, url: request.url, body: await request.text() })
      return new Response('ok')
    },
  })
  const outbox = Bun.serve({ ...HERE, fetch: () => Response.json(sent) })
  const proxy = makeProxy(host.url)
  await new Promise<void>((resolve) => proxy.listen(HERE.port, HERE.hostname, resolve))
  const { address, port } = proxy.address() as net.AddressInfo

  return {
    env: { HTTPS_PROXY: `http://${address}:${port}`, NODE_EXTRA_CA_CERTS: cert },
    url: `https://${HOST}`,
    outboxUrl: outbox.url.origin,
    close: async () => {
      proxy.close()
      await Promise.all([host.stop(true), outbox.stop(true)])
    },
  }
}
