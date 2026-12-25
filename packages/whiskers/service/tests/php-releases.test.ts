import { describe, expect, test } from 'bun:test'
import type { SentryEvent } from '@code-whiskers/whiskers-domain'
import { eventCulpritOf, fingerprintOf } from '../src/tracker'

const thrownIn = (filename: string, fn: string): SentryEvent => ({
  exception: {
    values: [
      {
        type: 'Shop\\Declined',
        value: 'no such order',
        stacktrace: { frames: [{ in_app: true, filename, function: fn }] },
      },
    ],
  },
})
const closureOf = (method: string, line: number) =>
  `Shop\\Orders::{closure:Shop\\Orders::${method}():${line}}`

describe('an error in PHP, from one release to the next', () => {
  test.each<[string, (release: number) => [string, string]]>([
    ['with a line more above the closure', (n) => ['/src/Orders.php', closureOf('route', 12 + n)]],
    [
      'in a closure within a closure',
      (n) => ['/src/Orders.php', `{closure:${closureOf('route', 12 + n)}:${14 + n}}`],
    ],
    [
      'where every release has a folder of its own',
      (n) => [`/srv/shop/releases/${42 + n}/src/pay.php`, 'pay'],
    ],
    [
      'in a file of routes, whose closures bear its path',
      (n) => {
        const file = `/srv/shop/releases/2026122510300${n}/routes.php`
        return [file, `{closure:${file}:${2 + n}}`]
      },
    ],
  ])('is one issue %s, and says where it is now', (_, at) => {
    const [before, after] = [thrownIn(...at(0)), thrownIn(...at(1))]
    expect(fingerprintOf(after)).toBe(fingerprintOf(before))
    expect(eventCulpritOf(after)).toBe(at(1).join(':'))
  })

  test('is two where two functions threw it', () => {
    const keyOf = (method: string) =>
      fingerprintOf(thrownIn('/src/Orders.php', closureOf(method, 12)))
    expect(keyOf('route')).not.toBe(keyOf('totals'))
  })
})
