import { cn } from '@code-whiskers/ui/lib/utils'
import { IconAlertCircle, IconHourglass } from '@tabler/icons-react'
import {
  SortMenu,
  TOOLBAR_BUTTON,
  TOOLBAR_BUTTON_ACTIVE,
  Toolbar,
  ToolbarSearch,
  ToolbarSpacer,
} from '@/components/shared/toolbar'
import { useDebouncedText } from '@/shared/debounced-text'
import { ScopePicker } from '../../scope-picker'
import { FacetMenu } from '../shared/facet-menu'
import { RangePicker } from '../shared/range-picker'
import { SourceMenus } from '../shared/source-menus'
import { minDurationOptions, SORT_OPTIONS, TRACE_RANGE_FALLBACK, type TracesPartProps } from './lib'

export function TracesToolbar({ state }: TracesPartProps) {
  const { search, window, update } = state
  const [draft, setDraft] = useDebouncedText(search.q ?? '', (q) =>
    update({ q: q || undefined }, { replace: true }),
  )

  return (
    <Toolbar className="max-md:static">
      <ScopePicker />
      <SourceMenus
        signal="spans"
        window={window}
        service={search.service}
        environment={search.environment}
        onChange={update}
      />
      <button
        type="button"
        aria-pressed={!!search.errors}
        onClick={() => update({ errors: !search.errors })}
        className={cn(TOOLBAR_BUTTON, search.errors && TOOLBAR_BUTTON_ACTIVE)}
      >
        <IconAlertCircle className="size-3.5" stroke={1.75} />
        Failed
      </button>
      <FacetMenu
        label="Duration"
        allLabel="Any duration"
        icon={IconHourglass}
        value={search.minMs === undefined ? undefined : String(search.minMs)}
        options={minDurationOptions(search.minMs)}
        onChange={(value) => update({ minMs: Number(value) || undefined })}
      />
      <ToolbarSpacer />
      <ToolbarSearch
        value={draft}
        onValueChange={setDraft}
        placeholder="Name or id…"
        className="@min-[0px]/toolbar:basis-28"
      />
      <SortMenu
        value={search.sort ?? 'recent'}
        options={SORT_OPTIONS}
        onValueChange={(sort) => update({ sort: sort === 'slowest' ? 'slowest' : undefined })}
      />
      <RangePicker search={search} fallback={TRACE_RANGE_FALLBACK} onChange={update} />
    </Toolbar>
  )
}
