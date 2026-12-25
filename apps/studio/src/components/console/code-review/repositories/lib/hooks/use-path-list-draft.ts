import { useState } from 'react'
import type { PathListDraft, PathListDraftInput, TypedPathList } from '../types'
import { changedMeanwhile, isSamePaths, parsePathList, pathListProblem } from '../utils'
import { PATH_LIST } from '../values'

/**
 * What was typed stays until it is saved: a refused change is no reason to type it again. A list
 * that somebody else changed meanwhile is not replaced before its writer has read so.
 */
export function usePathListDraft({
  list,
  repository,
  onChange,
  onClose,
}: PathListDraftInput): PathListDraft {
  const { start } = PATH_LIST[list]
  const stored = repository[list]
  const [typed, setTyped] = useState<TypedPathList>()
  const [news, setNews] = useState<string>()
  const [isTried, setIsTried] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const text = typed?.text ?? stored.join('\n')
  const paths = parsePathList(text)
  const problem = pathListProblem(list, paths)
  const setText = (next: string) => setTyped({ text: next, over: typed?.over ?? stored })

  return {
    text,
    setText,
    problem: isTried ? (problem ?? news) : undefined,
    isSaving,
    hasDefault: start.length > 0 && !isSamePaths(paths, start),
    reset: () => setText(start.join('\n')),
    save: async () => {
      setIsTried(true)
      if (problem) return
      if (isSamePaths(paths, stored)) return onClose()
      if (typed && !isSamePaths(typed.over, stored)) {
        setTyped({ text, over: stored })
        return setNews(changedMeanwhile(stored))
      }
      setIsSaving(true)
      const isSaved = await onChange(repository, { [list]: paths })
      setIsSaving(false)
      if (isSaved) onClose()
    },
  }
}
