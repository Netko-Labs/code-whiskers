import { afterEach, beforeEach, expect, test } from 'bun:test'
import { X509Certificate } from 'node:crypto'
import * as fs from 'node:fs'
import { tmpdir } from 'node:os'
import * as path from 'node:path'
import { openOutside } from '../src/utils/outside'

let folder: string

beforeEach(() => {
  folder = fs.mkdtempSync(path.join(tmpdir(), 'outside-'))
})
afterEach(() => fs.rmSync(folder, { recursive: true, force: true }))

test('has a key that no busy machine has to search primes for', async () => {
  const outside = await openOutside(folder)
  await outside.close()

  const certificate = fs.readFileSync(outside.env.NODE_EXTRA_CA_CERTS)
  expect(new X509Certificate(certificate).publicKey.asymmetricKeyType).toBe('ec')
})
