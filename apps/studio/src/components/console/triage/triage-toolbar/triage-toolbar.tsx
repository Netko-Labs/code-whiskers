import { IconHistory } from '@tabler/icons-react'
import { PageTabs } from '@/components/shared/page'
import { FilterToggle, Toolbar, ToolbarSearch, ToolbarSpacer } from '@/components/shared/toolbar'
import { ScopePicker } from '../../scope-picker'
import { ScopeOnlyToolbar } from '../../shared/scope-gate'
import { SEARCH_PLACEHOLDER, type TriageToolbarProps, tabsOf } from '../lib'

/**
 * Where, which kind, what waits or what was decided, then the words. Nothing has no kinds to pick, and
 * where nothing ever arrived nothing was decided either.
 */
export function TriageToolbar({ model, words, show }: TriageToolbarProps) {
  const { bucket, scope, filter, isDone, isEmpty, isFresh, counts } = model
  const [typed, setTyped] = words
  const hasDone = bucket !== 'snoozed' && (!isFresh || isDone)

  if (scope.isGone || (isEmpty && !hasDone)) return <ScopeOnlyToolbar />

  return (
    <Toolbar>
      {(!isEmpty || scope.value) && <ScopePicker />}
      {!isEmpty && (
        <PageTabs
          label="Kind"
          placement="toolbar"
          items={[
            {
              key: 'all',
              label: 'All',
              isActive: !filter,
              onSelect: () => show({ filter: undefined }),
            },
            ...tabsOf(bucket, isDone).map((tab) => ({
              key: tab.filter,
              label: tab.label,
              ...counts.kinds[tab.filter],
              isActive: tab.filter === filter,
              onSelect: () => show({ filter: tab.filter }),
            })),
          ]}
        />
      )}
      {hasDone && (
        <FilterToggle
          label="Show done"
          icon={IconHistory}
          title="What was decided in the last 7 days, and by whom"
          isOnly={!isEmpty}
          isOn={isDone}
          onToggle={() => show({ done: isDone ? undefined : 1 })}
        />
      )}
      {!isEmpty && (
        <>
          <ToolbarSpacer />
          <ToolbarSearch value={typed} onValueChange={setTyped} placeholder={SEARCH_PLACEHOLDER} />
        </>
      )}
    </Toolbar>
  )
}
