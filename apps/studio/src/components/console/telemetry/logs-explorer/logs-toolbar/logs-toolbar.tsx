import { PageTabs } from '@/components/shared/page'
import { FilterChips, Toolbar } from '@/components/shared/toolbar'
import { ScopePicker } from '../../../scope-picker'
import { RangePicker } from '../../shared/range-picker'
import { SourceMenus } from '../../shared/source-menus'
import {
  applyQuery,
  LOG_RANGE_FALLBACK,
  type LogsToolbarProps,
  logChips,
  parseQueryText,
  withoutChips,
} from '../lib'
import { LogsQueryInput } from './logs-query-input'

/** Where, which view, what to look for, who said it, when. Levels are chosen on the chart below. */
export function LogsToolbar({ explorer, footRef }: LogsToolbarProps) {
  const { search, window, update } = explorer
  const isPatterns = search.view === 'patterns'
  const chips = logChips(search)

  return (
    <Toolbar className="max-md:static">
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
      <LogsQueryInput
        key={search.q ?? ''}
        initial={search.q ?? ''}
        onSubmit={(text) => {
          const parsed = parseQueryText(text)
          update(applyQuery(search, parsed))
          return parsed.text
        }}
      />
      <SourceMenus
        signal="logs"
        window={window}
        service={search.service}
        environment={search.environment}
        onChange={update}
      />
      <RangePicker search={search} fallback={LOG_RANGE_FALLBACK} onChange={update} />
      <FilterChips
        chips={chips.map(({ without, ...chip }) => ({ ...chip, onRemove: () => update(without) }))}
        onClearAll={() => update(withoutChips(chips))}
        className="basis-full"
      />
      <div
        ref={footRef}
        className="pointer-events-none absolute inset-x-0 top-full flex h-0 justify-center max-md:hidden"
      />
    </Toolbar>
  )
}
