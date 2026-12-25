import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { isIP } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { $ } from 'bun'
import type { Certificate } from './types'

/** Vouches for itself, for a day: made here so that no private key is kept in the repository. */
export async function certificateFor(...hosts: string[]): Promise<Certificate> {
  const folder = await mkdtemp(join(tmpdir(), 'certificate-'))
  const names = hosts.map((host) => `${isIP(host) ? 'IP' : 'DNS'}:${host}`).join(',')
  await $`openssl req -x509 -days 1 -nodes -newkey rsa:2048 -keyout key.pem -out cert.pem \
    -subj /CN=${hosts[0]} -addext subjectAltName=${names}`
    .cwd(folder)
    .quiet()
  const key = await readFile(join(folder, 'key.pem'), 'utf8')
  const cert = await readFile(join(folder, 'cert.pem'), 'utf8')
  await rm(folder, { recursive: true })
  return { key, cert }
}
