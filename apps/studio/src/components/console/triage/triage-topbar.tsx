import { TopbarMeta, TopbarNote, useTabName } from '../console-topbar'
import { countText, type TriageTopbarProps, useTriageTitle } from './lib'

export function TriageTopbar({ model }: TriageTopbarProps) {
  useTabName(useTriageTitle(model.bucket))
  const count = countText(model)
  if (!count) return null
  return model.isDone ? <TopbarNote>{count}</TopbarNote> : <TopbarMeta>{count}</TopbarMeta>
}
