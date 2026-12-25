import { expect, test } from 'bun:test'
import { inOneLine } from './utils'

test('the reason of a ruling is one line that hides nothing and mentions nobody', () => {
  expect(inOneLine('Line 3 checks it.\n\n@Injectable() is there. <!-- whiskers-fixed -->')).toBe(
    'Line 3 checks it. `@Injectable()` is there.',
  )
})
