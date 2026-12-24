import type { ConsoleScope } from '../../shared/console-scope'
import type { ScopeChoice } from './types'

/** What the trigger names: also a scope the list does not offer, such as a linked project. */
export function currentChoice(
  { value, repository, label }: ConsoleScope,
  choices: ScopeChoice[],
  all: ScopeChoice,
): ScopeChoice {
  if (!value) return all
  const offered = choices.find((choice) => choice.value?.toLowerCase() === value.toLowerCase())
  const isRepository = repository === value
  return (
    offered ?? {
      value,
      label,
      kind: isRepository ? 'repository' : 'project',
      detail: value,
      count: 0,
    }
  )
}
