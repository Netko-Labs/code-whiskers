import { IconBellOff } from '@tabler/icons-react'
import { useNavigate } from '@tanstack/react-router'
import { ClearFilters, FilterChips, FilterToggle } from '@/components/shared/toolbar'
import type { ActivityFiltersProps, ActivitySearch } from './lib'

/** In the URL, so a rule links to its own history and a page of failures can be shared. */
export function ActivityFilters({ model, search }: ActivityFiltersProps) {
  const navigate = useNavigate()
  const show = (next: ActivitySearch) =>
    void navigate({ to: '/console/alerts/activity', search: next, replace: true })
  const isMissedOnly = search.missed === '1'

  return (
    <>
      {(model.missed > 0 || isMissedOnly) && (
        <FilterToggle
          label="Not delivered"
          icon={IconBellOff}
          count={model.missed}
          isOn={isMissedOnly}
          onToggle={() => show({ rule: search.rule, missed: isMissedOnly ? undefined : '1' })}
        />
      )}
      <ClearFilters isShown={Boolean(search.rule || search.missed)} onClear={() => show({})} />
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
    </>
  )
}
