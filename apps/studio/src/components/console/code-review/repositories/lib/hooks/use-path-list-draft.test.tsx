import { beforeEach, describe, expect, test } from 'bun:test'
import type { RepositoryChange } from '@/integrations/studio-api'
import { walkHook } from '@/shared/walk-hook'
import { repository } from '../../../shared/review-fixtures'
import type { PathListKey } from '../types'
import { usePathListDraft } from './use-path-list-draft'

/** Types over what the repository has and saves it: what was sent, and whether the editor closed. */
async function save(typed: string, isAccepted = true, list: PathListKey = 'docsPaths') {
  const sent: RepositoryChange[] = []
  let isClosed = false
  const useDraft = () =>
    usePathListDraft({
      list,
      repository: repository(),
      onChange: async (_, change) => {
        sent.push(change)
        return isAccepted
      },
      onClose: () => {
        isClosed = true
      },
    })
  await walkHook(useDraft, (draft) => draft.setText(typed)).save()
  return { sent, isClosed }
}

test('a change that was refused leaves the editor open, so nobody types it again', async () => {
  const sent = [{ docsPaths: ['adr/**', '!adr/drafts/**'] }]
  expect(await save('adr/**\n!adr/drafts/**', false)).toEqual({ sent, isClosed: false })
  expect(await save('adr/**\n!adr/drafts/**')).toEqual({ sent, isClosed: true })
})

test('what is not reviewed is saved as a list of its own, which starts empty', async () => {
  const sent = [{ unreviewedPaths: ['src/schema.d.ts'] }]
  expect(await save('src/schema.d.ts', true, 'unreviewedPaths')).toEqual({ sent, isClosed: true })
  expect(await save('\n', true, 'unreviewedPaths')).toEqual({ sent: [], isClosed: true })
})

test('what studio would refuse is not sent, and what is there already needs no saving', async () => {
  expect(await save('a'.repeat(201))).toEqual({ sent: [], isClosed: false })
  expect(await save(' *.md\n\ndocs/**\n')).toEqual({ sent: [], isClosed: true })
})

describe('a list somebody else changes while its editor is open', () => {
  const sent: RepositoryChange[] = []
  let stored = repository()
  const theirs = (...unreviewedPaths: string[]) => {
    stored = repository({ unreviewedPaths })
  }
  const useDraft = () =>
    usePathListDraft({
      list: 'unreviewedPaths',
      repository: stored,
      onChange: async (_, change) => {
        sent.push(change)
        return true
      },
      onClose: () => undefined,
    })
  beforeEach(() => {
    sent.length = 0
    theirs('gen/**')
  })

  test('is not replaced before whoever typed over it has read what it is now', async () => {
    const draft = walkHook(
      useDraft,
      ({ setText }) => setText('gen/**\nsrc/a.ts'),
      () => theirs(),
      ({ save }) => void save(),
    )
    expect(sent).toEqual([])
    expect(draft).toMatchObject({
      text: 'gen/**\nsrc/a.ts',
      problem:
        'This list was changed while you edited it. It now has no pattern. Save again to replace it.',
    })
    await draft.save()
    expect(sent).toEqual([{ unreviewedPaths: ['gen/**', 'src/a.ts'] }])
  })

  test('is shown as it is until somebody types', async () => {
    const draft = walkHook(
      useDraft,
      () => theirs('gen/**', '*.snap'),
      ({ setText, text }) => setText(`${text}\nsrc/a.ts`),
    )
    await draft.save()
    expect(sent).toEqual([{ unreviewedPaths: ['gen/**', '*.snap', 'src/a.ts'] }])
  })
})
