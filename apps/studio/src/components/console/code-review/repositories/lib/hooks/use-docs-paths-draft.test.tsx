import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { RepositoryChange } from '@/integrations/studio-api'
import { repository } from '../../../shared/review-fixtures'
import type { DocsPathsDraft } from '../types'
import { useDocsPathsDraft } from './use-docs-paths-draft'

/** Types over what the repository has and saves it: what was sent, and whether the editor closed. */
async function save(typed: string, isAccepted = true) {
  const sent: RepositoryChange[] = []
  let isClosed = false
  let draft: DocsPathsDraft | undefined
  const Form = () => {
    draft = useDocsPathsDraft({
      repository: repository(),
      onChange: async (_, change) => {
        sent.push(change)
        return isAccepted
      },
      onClose: () => {
        isClosed = true
      },
    })
    if (draft.text !== typed) draft.setText(typed)
    return null
  }
  renderToStaticMarkup(<Form />)
  await draft?.save()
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
