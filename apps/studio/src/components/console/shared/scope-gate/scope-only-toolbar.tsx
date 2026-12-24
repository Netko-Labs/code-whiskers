import { Toolbar } from '@/components/shared/toolbar'
import { ScopePicker } from '../../scope-picker'
import { useConsoleScope } from '../console-scope'

/** What stays of a toolbar over an empty page: the scope, when one is on and may be the reason. */
export function ScopeOnlyToolbar() {
  const { value } = useConsoleScope()
  if (!value) return null
  return (
    <Toolbar>
      <ScopePicker />
    </Toolbar>
  )
}
