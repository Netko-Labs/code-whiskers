import { expect, test } from 'bun:test'
import {
  addition,
  allDone,
  filesShown,
  grown,
  last,
  merged,
  model,
  readWith,
  useFakeWorld,
} from './support'

const RUN = 'bin/run'
const INIT = 'src/__init__.py'
const OLD = 'src/refund.ts'
const NEW = 'src/refunds.ts'

const mode = (was: string, now: string) =>
  `diff --git a/${RUN} b/${RUN}\nold mode ${was}\nnew mode ${now}\n`
const named = (from: string, to: string) =>
  `diff --git a/${from} b/${to}\nsimilarity index 100%\nrename from ${from}\nrename to ${to}\n`
const added = `diff --git a/${INIT} b/${INIT}\nnew file mode 100644\nindex 0000000..e69de29\n`
const gone = `diff --git a/${INIT} b/${INIT}\ndeleted file mode 100644\nindex e69de29..0000000\n`

useFakeWorld()

test.each([
  [mode('100644', '100755'), mode('100755', '100644'), RUN, 'new mode 100644'],
  [named(OLD, NEW), named(NEW, OLD), NEW, `rename to ${OLD}`],
  [added, gone, INIT, 'deleted file mode'],
  [gone, added, INIT, 'new file mode'],
])('a merge beside a change taken back in %s', async (then, back, path, said) => {
  const pull = await readWith({ diff: addition('one', 10) + then })
  await merged(pull, 'b', grown('one') + back, addition('one', 14))
  await allDone()
  expect(filesShown().slice(1)).toEqual([[path, 'src/one.ts']])
  expect(model.prompts.at(-1)).toContain(said)
  expect(await last()).toMatchObject({ round: 2, verdict: 'approve' })
})

test('a mode set back in the very file that is read again', async () => {
  const run = (diff: string) => diff.replaceAll('src/one.ts', RUN)
  const initial = run(addition('one', 10)).replace(
    'index ',
    'old mode 100644\nnew mode 100755\nindex ',
  )
  const push = run(grown('one')).replace('index ', 'old mode 100755\nnew mode 100644\nindex ')
  const pull = await readWith({ diff: initial })
  await merged(pull, 'b', push, run(addition('one', 14)))
  await allDone()
  expect(model.prompts.at(-1)).toContain('new mode 100644')
  expect(model.prompts.at(-1)).not.toContain('// four')
  expect(await last()).toMatchObject({ round: 2 })
})
