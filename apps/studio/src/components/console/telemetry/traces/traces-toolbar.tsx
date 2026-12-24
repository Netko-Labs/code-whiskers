import { IconAlertCircle, IconHourglass } from '@tabler/icons-react'
import {
  ClearFilters,
  FacetMenu,
  FilterToggle,
  SortMenu,
  Toolbar,
  ToolbarSearch,
  ToolbarSpacer,
} from '@/components/shared/toolbar'
import { useDebouncedText } from '@/shared/debounced-text'
import { ScopePicker } from '../../scope-picker'
import { RangePicker } from '../shared/range-picker'
import { SourceMenus } from '../shared/source-menus'
import { minDurationOptions, SORT_OPTIONS, TRACE_RANGE_FALLBACK, type TracesPartProps } from './lib'

export function TracesToolbar({ state }: TracesPartProps) {
  const { search, window, update } = state
  const [draft, setDraft] = useDebouncedText(search.q ?? '', (q) =>
    update({ q: q || undefined }, { replace: true }),
  )

  return (
    <Toolbar>
      <ScopePicker />
      <SourceMenus
        signal="spans"
        window={window}
        service={search.service}
        environment={search.environment}
        onChange={update}
      />
      <FilterToggle
        label="Failed"
        icon={IconAlertCircle}
        title="Traces with a failed span"
        isOn={!!search.errors}
        onToggle={() => update({ errors: !search.errors })}
      />
      <FacetMenu
        label="Duration"
        allLabel="Any duration"
        icon={IconHourglass}
        value={search.minMs === undefined ? undefined : String(search.minMs)}
        options={minDurationOptions(search.minMs)}
        onChange={(value) => update({ minMs: Number(value) || undefined })}
      />
      <ClearFilters isShown={state.isFiltered} onClear={state.clearFilters} />
      <ToolbarSpacer />
      <ToolbarSearch value={draft} onValueChange={setDraft} placeholder="Name or id…" />
      <SortMenu
        value={search.sort ?? 'recent'}
        options={SORT_OPTIONS}
        onValueChange={(sort) => update({ sort: sort === 'slowest' ? 'slowest' : undefined })}
      />
      <RangePicker search={search} fallback={TRACE_RANGE_FALLBACK} onChange={update} />
    </Toolbar>
  )
}
