import { expect, test } from 'bun:test'
import { isValidElement, type ReactNode } from 'react'
import { walkHook } from '@/shared/walk-hook'
import { repository } from '../shared/review-fixtures'
import type { PathListEditor } from './lib'
import { RepositoryRow } from './repository-row'

/** The editors a row hands to the lists it shows, one after the other. */
function editorsIn(node: ReactNode): PathListEditor[] {
  if (Array.isArray(node)) return node.flatMap(editorsIn)
  if (!isValidElement<{ children?: ReactNode; editor?: PathListEditor }>(node)) return []
  const { children, editor } = node.props
  return editor ? [editor] : editorsIn(children)
}

test('what is not reviewed opens in a repository whose pushes of docs are read too', () => {
  const entry = { repository: repository({ isDocsOnlySkipped: false }), slug: 'acme/web' }
  const useRow = () =>
    RepositoryRow({
      entry,
      isReviewPending: false,
      onChange: async () => true,
      onOpen: () => undefined,
    })
  const row = walkHook(useRow, (shown) => {
    for (const editor of editorsIn(shown)) editor.toggle()
  })
  expect(editorsIn(row)).toEqual([expect.objectContaining({ isEditing: true })])
})
