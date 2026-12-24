import { PageTabs } from '@/components/shared/page'
import { ClearFilters, FilterChips, Toolbar, ToolbarSearch } from '@/components/shared/toolbar'
import { ScopePicker } from '../../../scope-picker'
import { RangePicker } from '../../shared/range-picker'
import { SourceMenus } from '../../shared/source-menus'
import { LOG_RANGE_FALLBACK, type LogsToolbarProps, logChips } from '../lib'
import { QUERY_HINT, useLogsQuery } from './lib'

/** The search takes all the room there is: a filter is typed into it. Levels are chosen on the chart. */
export function LogsToolbar({ explorer, footRef }: LogsToolbarProps) {
  const { search, window, update } = explorer
  const query = useLogsQuery(explorer)
  const isPatterns = search.view === 'patterns'

  return (
    <Toolbar>
      <ScopePicker />
      <PageTabs
        label="Logs view"
        placement="toolbar"
        items={[
          {
            key: 'stream',
            label: 'Stream',
            isActive: !isPatterns,
            onSelect: () => update({ view: undefined }),
          },
          {
            key: 'patterns',
            label: 'Patterns',
            isActive: isPatterns,
            onSelect: () => update({ view: 'patterns' }),
          },
        ]}
      />
      <SourceMenus
        signal="logs"
        window={window}
        service={search.service}
        environment={search.environment}
        onChange={update}
      />
      <ClearFilters isShown={explorer.isFiltered} onClear={explorer.clearFilters} />
      <ToolbarSearch
        value={query.draft}
        onValueChange={query.setDraft}
        onEnter={query.onEnter}
        placeholder={QUERY_HINT}
        className="@min-2xl/toolbar:max-w-none"
      />
      <RangePicker search={search} fallback={LOG_RANGE_FALLBACK} onChange={update} />
      <FilterChips
        chips={logChips(search).map(({ without, ...chip }) => ({
          ...chip,
          onRemove: () => update(without),
        }))}
      />
      <div
        ref={footRef}
        className="pointer-events-none absolute inset-x-0 top-full flex h-0 justify-center max-md:hidden"
      />
    </Toolbar>
  )
}
