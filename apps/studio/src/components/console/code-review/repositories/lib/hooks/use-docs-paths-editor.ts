import { useRef, useState } from 'react'
import type { DocsPathsEditor } from '../types'

/** Opens under the button that asks for it, and gives that the focus back when it closes. */
export function useDocsPathsEditor(isDocsSkipped: boolean): DocsPathsEditor {
  const opener = useRef<HTMLButtonElement>(null)
  const [isEditing, setIsEditing] = useState(false)
  // Not `close`: its button went with the setting, and the focus is on the switch that did it.
  if (isEditing && !isDocsSkipped) setIsEditing(false)

  return {
    opener,
    isEditing,
    toggle: () => setIsEditing((wasEditing) => !wasEditing),
    close: () => {
      opener.current?.focus()
      setIsEditing(false)
    },
  }
}
