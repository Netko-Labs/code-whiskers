import { expect, test } from 'bun:test'
import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { RuleDraft } from '../types'
import { EMPTY_DRAFT } from '../values'
import { useRuleDraft } from './use-rule-draft'

const ACME: RuleDraft = { ...EMPTY_DRAFT, installationId: 1 }
const UMBRELLA: RuleDraft = { ...EMPTY_DRAFT, installationId: 2 }

/** Opens a new rule for acme, types a name or nothing, and then picks umbrella in the sidebar. */
function pickedMeanwhile(name: string): RuleDraft | undefined {
  let last: RuleDraft | undefined
  const Editor = () => {
    const [initial, setInitial] = useState(ACME)
    const { draft, dispatch } = useRuleDraft(initial, false)
    if (draft.name !== name) dispatch({ kind: 'set', patch: { name } })
    else if (initial === ACME) setInitial(UMBRELLA)
    last = draft
    return null
  }
  renderToStaticMarkup(<Editor />)
  return last
}

test('a new rule nobody began moves to the organization picked meanwhile, a begun one stays', () => {
  expect(pickedMeanwhile('')).toEqual(UMBRELLA)
  expect(pickedMeanwhile('Checkout is down')).toEqual({ ...ACME, name: 'Checkout is down' })
})
