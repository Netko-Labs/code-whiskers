import { expect, test } from 'bun:test'
import { Glob } from 'bun'

const CONSOLE = `${import.meta.dir}/..`

/** Their one filled button saves a rule, or leaves for GitHub. */
const MAKE_NOTHING = ['alerts/rule-editor/rule-header.tsx', 'settings/github/github-actions.tsx']

const FILLED = /<Button\b(?![^>]*variant=)[^>]*size="sm"|buttonVariants\(\{ size: 'sm' \}\)/

test('whatever a page makes, its top bar offers it in the same words', async () => {
  const found: string[] = []
  for await (const path of new Glob('**/*.tsx').scan(CONSOLE)) {
    const source = await Bun.file(`${CONSOLE}/${path}`).text()
    const [, actions] = /<TopbarActions>([\s\S]*?)<\/TopbarActions>/.exec(source) ?? []
    if (actions && FILLED.test(actions) && !actions.includes('<NewLabel thing=')) found.push(path)
  }
  expect(found.filter((path) => !MAKE_NOTHING.includes(path))).toEqual([])
})
