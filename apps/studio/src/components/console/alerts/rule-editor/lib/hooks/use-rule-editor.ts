import { useState } from 'react'
import type { AlertRule } from '@/integrations/alerts-api'
import { ruleSentence, suggestedName } from '../../../shared/rule-copy'
import type { RuleDraft, RuleEditorModel } from '../types'
import { inputFromDraft, namesOfDraft, problemsOf, shapeOfDraft, standingProblems } from '../utils'
import { useRuleChoices } from './use-rule-choices'
import { useRuleDraft } from './use-rule-draft'
import { useRuleSave } from './use-rule-save'

export function useRuleEditor(initial: RuleDraft, rule: AlertRule | null): RuleEditorModel {
  const { draft, base, isDirty, dispatch, keep, discard } = useRuleDraft(initial, rule !== null)
  const [isTried, setTried] = useState(false)
  const choices = useRuleChoices(draft.installationId, rule?.organization)
  const { isSaving, save } = useRuleSave(rule)

  const shape = shapeOfDraft(draft)
  const names = namesOfDraft(draft, choices.projects, choices.destinations)
  const name = suggestedName(shape, names.projects)
  const problems = problemsOf(draft, choices.destinations)

  return {
    ...choices,
    draft,
    dispatch,
    problems: isTried
      ? problems
      : standingProblems(problems, problemsOf(base, choices.destinations)),
    sentence: ruleSentence(shape, names),
    suggestedName: name,
    isWaiting: !rule || rule.state === 'waiting',
    isDirty,
    isSaving,
    submit: () => {
      setTried(true)
      const input = inputFromDraft(draft, name)
      if (!input || Object.keys(problems).length > 0 || isSaving) return
      // This draft and no later one: what is typed until the answer comes is not saved yet.
      const onSaved = () => {
        keep(draft)
        setTried(false)
      }
      save({ input, onSaved })
    },
    discard: () => {
      discard()
      setTried(false)
    },
  }
}
