import { describe, expect, test } from 'bun:test'
import type { SentryEvent, SentryFrame } from '@code-whiskers/whiskers-domain'
import { fingerprintOf } from '../src/tracker'

const FAR_INTO_THE_LINE = 28_460

const thrownIn = (filename: string, frame?: Partial<SentryFrame>): SentryEvent => ({
  exception: {
    values: [
      {
        type: 'Error',
        value: 'request failed',
        stacktrace: { frames: [{ in_app: true, filename, colno: 240, ...frame }] },
      },
    ],
  },
})
const keyOf = (filename: string, frame?: Partial<SentryFrame>) =>
  fingerprintOf(thrownIn(filename, frame)).replace('Error|request failed|', '')

describe('the next build of a framework that names its files by a hash alone', () => {
  test.each([
    ['app:///_next/static/chunks/', '3zg16qadyvt2-.js', '1zwtx8scc1oox.js', '<hash>.js'],
    ['app:///_next/static/chunks/', '0~q3k.x7y_ab-.js', '1k~0.2wz-x_9b.js', '<hash>.js'],
    [
      'https://shop.test/_next/static/chunks/',
      'turbopack-2lihmh2pdnr2x.js?dpl=dpl_1',
      'turbopack-47-0b3w_k9qe2.js?dpl=dpl_2',
      'turbopack-<hash>.js',
    ],
    [
      '/srv/shop/.next/server/chunks/ssr/',
      '[root-of-the-server]__1tnly6_78hp5v._.js',
      '[root-of-the-server]__19sfz6ndaz4eg._.js',
      '[root-of-the-server]__<hash>._.js',
    ],
    [
      '/srv/shop/.next/server/chunks/',
      '[root-of-the-server]__0-k3x_a._.js',
      '[root-of-the-server]__1b9q2z7._.js',
      '[root-of-the-server]__<hash>._.js',
    ],
    ['https://shop.test/_nuxt/', 'DkPmZaqx.js', 'k3f9a2q-.js', '<hash>.js'],
    ['https://shop.test/_app/immutable/chunks/', 'Beqi9dRN.js', 'HdLyVL_C.js', '<hash>.js'],
    ['https://shop.test/_app/immutable/nodes/', '2.CN8XI1rv.js', '2.k3f9a2q-.js', '2.<hash>.js'],
  ])('%s%s is the same code', (folder, one, other, name) => {
    expect(keyOf(`${folder}${one}`, { function: 'Xy' })).toBe(`${folder}${name}:`)
    expect(keyOf(`${folder}${other}`, { function: 'e' })).toBe(`${folder}${name}:`)
  })

  test('is known by its folder where Node names the file without one', () => {
    const inModule = (module: string) =>
      keyOf(`/srv/shop/.next/server/chunks/${module}.js`, { module })
    expect(inModule('[root-of-the-server]__18gnehz_lbryt._')).toBe(
      '[root-of-the-server]__<hash>._:',
    )
    expect(inModule('app_page_tsx_0pxmutwxt3q37._')).toBe('app_page_tsx_<hash>._:')
  })
})

test.each(['index-DkPmZaqx.js', 'index-k3f9a2q-.js', 'index-20261226.js'])(
  'a hash like the one of %s is told from a name by the endless line it stands in',
  (name) => {
    expect(keyOf(`/assets/${name}`, { colno: FAR_INTO_THE_LINE })).toBe('/assets/index-<hash>.js:')
  },
)

test('a preview has a hash in its address as well', () => {
  const previewed = (host: string, name: string) =>
    keyOf(`https://${host}.shop.pages.dev/assets/index-${name}.js`)
  expect(previewed('8f3a2b1c', 'BkX3f9aQ')).toBe(previewed('01c4d5e6', 'D_x-9aBc'))
})

describe('a name that a person gave', () => {
  test.each([
    'https://shop.test/js/2024-invoices.js',
    '/srv/shop/.next/server/pages/2024-invoices.js',
    'http://localhost:3000/_nuxt/composables/useOrder.js',
    'https://shop.test/js/order-UserCard.js',
  ])('%s tells it from other code', (filename) => {
    expect(keyOf(filename, { function: 'close' })).toBe(`${filename}:close`)
  })

  test.each([
    'https://shop.test/js/page-checkout.js',
    'https://shop.test/js/page-about-us.js',
    'https://app.shop1234.test/js/cart.js',
  ])('%s does so in an endless line too', (filename) => {
    expect(keyOf(filename, { function: 'e', colno: FAR_INTO_THE_LINE })).toBe(`${filename}:`)
  })
})
