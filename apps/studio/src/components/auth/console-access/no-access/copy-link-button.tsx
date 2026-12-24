import { Button } from '@code-whiskers/ui/components/button'
import { useState } from 'react'
import { APPROVE_PATH } from '../lib'

/** The page a member approves on; it asks them to sign in first and then opens. */
export function CopyLinkButton() {
  const [label, setLabel] = useState('Copy the link')

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={() => {
        navigator.clipboard
          .writeText(new URL(APPROVE_PATH, window.location.origin).toString())
          .then(() => setLabel('Link copied'))
          .catch(() => setLabel('Clipboard refused'))
      }}
    >
      <span aria-live="polite">{label}</span>
    </Button>
  )
}
