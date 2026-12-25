import { expect, test } from 'bun:test'
import type { RepositoryChange } from '@/integrations/studio-api'
import { walkHook } from '@/shared/walk-hook'
import { repository } from '../../../shared/review-fixtures'
import { useDocsPathsDraft } from './use-docs-paths-draft'

/** Types over what the repository has and saves it: what was sent, and whether the editor closed. */
async function save(typed: string, isAccepted = true) {
  const sent: RepositoryChange[] = []
  let isClosed = false
  const useDraft = () =>
    useDocsPathsDraft({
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

test('what studio would refuse is not sent, and what is there already needs no saving', async () => {
  expect(await save('a'.repeat(201))).toEqual({ sent: [], isClosed: false })
  expect(await save(' *.md\n\ndocs/**\n')).toEqual({ sent: [], isClosed: true })
})
