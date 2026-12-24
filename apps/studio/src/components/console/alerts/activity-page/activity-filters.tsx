import { cn } from '@code-whiskers/ui/lib/utils'
import { useNavigate } from '@tanstack/react-router'
import { FilterChips, TOOLBAR_BUTTON, TOOLBAR_BUTTON_ACTIVE } from '@/components/shared/toolbar'
import type { ActivityFiltersProps, ActivitySearch } from './lib'

/** In the URL, so a rule links to its own history and a page of failures can be shared. */
export function ActivityFilters({ model, search }: ActivityFiltersProps) {
  const navigate = useNavigate()
  const show = (next: ActivitySearch) =>
    void navigate({ to: '/console/alerts/activity', search: next, replace: true })
  const isMissedOnly = search.missed === '1'

  return (
    <>
      {model.ruleName && (
        <FilterChips
          chips={[
            {
              key: 'rule',
              label: 'Rule',
              value: model.ruleName,
              onRemove: () => show({ missed: search.missed }),
            },
          ]}
        />
      )}
      {(model.missed > 0 || isMissedOnly) && (
        <button
          type="button"
          aria-pressed={isMissedOnly}
          onClick={() => show({ rule: search.rule, missed: isMissedOnly ? undefined : '1' })}
          className={cn(TOOLBAR_BUTTON, isMissedOnly && TOOLBAR_BUTTON_ACTIVE)}
        >
          Not delivered
          <span className="font-mono tabular-nums">{model.missed}</span>
        </button>
      )}
    </>
  )
}
