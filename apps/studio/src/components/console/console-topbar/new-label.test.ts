import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'

/** Its one filled button saves a rule. */
const MAKE_NOTHING = ['alerts/rule-editor/rule-header.tsx']

const FILLED = /<Button\b(?![^>]*variant=)[^>]*size="sm"|buttonVariants\(\{ size: 'sm' \}\)/

test('whatever a page makes, its top bar offers it in the same words', async () => {
  const found = await pathsWhere('components/console', (text) => {
    const [, actions = ''] = /<TopbarActions>([\s\S]*?)<\/TopbarActions>/.exec(text) ?? []
    return FILLED.test(actions) && !actions.includes('<NewLabel thing=')
  })
  expect(found).toEqual(MAKE_NOTHING)
})
