import { describe, expect, test } from 'bun:test'
import {
  addition,
  allDone,
  committed,
  filesShown,
  grown,
  last,
  merged,
  model,
  movedDown,
  readWith,
  rebased,
  studio,
  useFakeWorld,
} from './support'

const FROM = 'src/refund.ts'
const ADDED = `diff --git a/${FROM} b/${FROM}
new file mode 100644
index 0000000..54c1e7a
--- /dev/null
+++ b/${FROM}
@@ -0,0 +1 @@
+export const refund = () => false
`

useFakeWorld()

describe.each(['vendor/refund.ts', 'private/refund.ts'])('a move to %s', (to) => {
  const move = movedDown(FROM, to)
  const paired = `diff --git a/${FROM} b/${to}\nsimilarity index 100%\nrename from ${FROM}\nrename to ${to}\n`
  const hidden = () => {
    expect(filesShown().at(-1)).toContain(FROM)
    expect(model.prompts.at(-1)).toContain(`rename from ${FROM}`)
    expect(model.prompts.at(-1)).not.toContain('export const refund')
    expect(model.prompts.at(-1)).not.toContain('// four')
    expect(model.prompts.at(-1)).not.toContain('export const all = 1')
  }

  test('shows that the old path is gone on the first review', async () => {
    studio.list('private/**')
    await readWith({ diff: move })
    hidden()
  })

  test('shows it on a later push too', async () => {
    studio.list('private/**')
    const other = addition('one', 10)
    const pull = await readWith({ diff: other })
    await committed(pull, 'b', move, other + move)
    await allDone()
    hidden()
    expect(await last()).toMatchObject({ round: 2 })
  })

  test('is shown once, also where the base branch goes on changing the file', async () => {
    studio.list('private/**')
    const pull = await readWith({ diff: move })
    const now = (ids: string) => move.replace('10bbbbb..14bbbbb', ids)
    const brought = `diff --git a/${to} b/${to}
index 14bbbbb..24bbbbb 100644
--- a/${to}
+++ b/${to}
@@ -9,1 +9,1 @@
-old()
+other()
`
    await merged(pull, 'b', brought, now('20bbbbb..24bbbbb'))
    await allDone()
    await rebased(pull, 'c', now('30bbbbb..34bbbbb'))
    await allDone()
    expect(filesShown()).toHaveLength(1)
    expect(await last()).toMatchObject({ round: 1, verdict: 'approve' })
  })

  test('keeps the old name when the pull request shows only edits at the new path', async () => {
    studio.list('private/**')
    const pull = await readWith({ diff: addition('one', 10) + ADDED })
    const edited = `diff --git a/${to} b/${to}
index 14aaaaa..54c1e7a 100644
--- a/${to}
+++ b/${to}
@@ -1 +1 @@
-export const refund = () => true
+export const refund = () => false
`
    await merged(pull, 'b', grown('one') + paired, addition('one', 14) + edited)
    await allDone()
    hidden()
    expect(await last()).toMatchObject({ round: 2 })
  })

  test('shows a deletion that git pairs with a file the base branch brings', async () => {
    studio.list('private/**')
    const pull = await readWith({ diff: addition('one', 10) + ADDED })
    await merged(pull, 'b', grown('one') + paired, addition('one', 14))
    await allDone()
    hidden()
    expect(await last()).toMatchObject({ round: 2 })
  })
})
