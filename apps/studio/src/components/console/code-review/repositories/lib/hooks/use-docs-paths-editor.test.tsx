import { expect, test } from 'bun:test'
import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { useDocsPathsEditor } from './use-docs-paths-editor'

/** Opened in the first render; each entry after it is one more, with docs skipped or not. */
function Editor({ isSkipped }: { isSkipped: boolean[] }) {
  const [step, setStep] = useState(0)
  const editor = useDocsPathsEditor(isSkipped[step] ?? false)
  if (step === 0) editor.toggle()
  if (step < isSkipped.length - 1) setStep(step + 1)
  return editor.isEditing ? 'open' : 'closed'
}

const after = (...isSkipped: boolean[]) =>
  renderToStaticMarkup(<Editor isSkipped={[true, ...isSkipped]} />)

test('the editor goes with the setting it is part of, and does not come back with it', () => {
  expect(after(true)).toBe('open')
  expect(after(false)).toBe('closed')
  expect(after(false, true)).toBe('closed')
})
