import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { $ } from 'bun'
import type { Certificate } from './types'

/** Vouches for itself, for a day: made here so that no private key is kept in the repository. */
export async function certificateFor(name: string): Promise<Certificate> {
  const folder = await mkdtemp(join(tmpdir(), 'certificate-'))
  await $`openssl req -x509 -days 1 -nodes -newkey rsa:2048 -keyout key.pem -out cert.pem \
    -subj /CN=${name} -addext subjectAltName=DNS:${name}`
    .cwd(folder)
    .quiet()
  const key = await readFile(join(folder, 'key.pem'), 'utf8')
  const cert = await readFile(join(folder, 'cert.pem'), 'utf8')
  await rm(folder, { recursive: true })
  return { key, cert }
}
