import { expect, test } from 'bun:test'
import { Glob } from 'bun'

const COMPONENTS = `${import.meta.dir}/../../components`

/** `endSession` throws the sentence to show; an address studio refused says why under its field. */
const OWN_WORDS = [
  'auth/console-access/no-access/ways-in.tsx',
  'console/alerts/shared/destination-dialog/lib/hooks/use-destination-form.ts',
  'console/console-nav/console-user-menu.tsx',
  'console/settings/account/account-browser.tsx',
]

test('what failed is said in words, not in what the browser threw', async () => {
  const found: string[] = []
  for await (const path of new Glob('**/*.{ts,tsx}').scan(COMPONENTS)) {
    if (/\berror\??\.message\b/.test(await Bun.file(`${COMPONENTS}/${path}`).text())) {
      found.push(path)
    }
  }
  expect(found.sort()).toEqual(OWN_WORDS)
})
