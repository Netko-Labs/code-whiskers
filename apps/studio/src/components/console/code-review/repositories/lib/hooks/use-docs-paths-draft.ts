import { DEFAULT_DOCS_PATHS } from '@code-whiskers/studio-domain'
import { useState } from 'react'
import type { DocsPathsDraft, DocsPathsDraftInput } from '../types'
import { docsPathsProblem, isDefaultPaths, isSamePaths, parseDocsPaths } from '../utils'

/** What was typed stays until it is saved: a refused change is no reason to type it again. */
export function useDocsPathsDraft({
  repository,
  onChange,
  onClose,
}: DocsPathsDraftInput): DocsPathsDraft {
  const [text, setText] = useState(repository.docsPaths.join('\n'))
  const [isTried, setIsTried] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const docsPaths = parseDocsPaths(text)
  const problem = docsPathsProblem(docsPaths)

  return {
    text,
    setText,
    problem: isTried ? problem : undefined,
    isSaving,
    isDefault: isDefaultPaths(docsPaths),
    reset: () => setText(DEFAULT_DOCS_PATHS.join('\n')),
    save: async () => {
      setIsTried(true)
      if (problem) return
      if (isSamePaths(docsPaths, repository.docsPaths)) return onClose()
      setIsSaving(true)
      const isSaved = await onChange(repository, { docsPaths })
      setIsSaving(false)
      if (isSaved) onClose()
    },
  }
}
