import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'

/** `endSession` throws the sentence to show; an address studio refused says why under its field. */
const OWN_WORDS = [
  'auth/console-access/no-access/ways-in.tsx',
  'console/alerts/shared/destination-dialog/lib/hooks/use-destination-form.ts',
  'console/shared/sign-out/utils.ts',
]

test('what failed is said in words, not in what the browser threw', async () => {
  const found = await pathsWhere('components', (text) => /\berror\??\.message\b/.test(text))
  expect(found).toEqual(OWN_WORDS)
})
