import { expect, test } from 'bun:test'
import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { KeyDialogs } from '../types'
import { useKeyDialogs } from './use-key-dialogs'

/** The dialogs after each step, taken while rendering: the server renders again with what it set. */
function after(...steps: ((dialogs: KeyDialogs) => void)[]): KeyDialogs {
  let dialogs: KeyDialogs | undefined
  const Page = () => {
    dialogs = useKeyDialogs()
    const [step, setStep] = useState(0)
    if (step < steps.length) {
      steps[step]?.(dialogs)
      setStep(step + 1)
    }
    return null
  }
  renderToStaticMarkup(<Page />)
  if (!dialogs) throw new Error('nothing was rendered')
  return dialogs
}

const name = (dialogs: KeyDialogs) => dialogs.name()

test('the focus stays with the new key: it is shown once, and Enter behind it would replace it', () => {
  const secret = { name: 'CI', key: 'cw_1', scope: 'read' as const }
  const shown = after(name, (dialogs) => dialogs.show(secret))
  expect(shown).toMatchObject({ isNaming: false, returnTo: false, secret: { isOpen: true } })
})

test('a name given up leads back to the button', () => {
  const given = after(name, (dialogs) => dialogs.cancel())
  expect(given.isNaming).toBe(false)
  expect(given.returnTo).toBe(given.addButton)
})
