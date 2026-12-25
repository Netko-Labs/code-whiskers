import { IconTags } from '@tabler/icons-react'
import { PageTabs } from '@/components/shared/page'
import {
  ClearFilters,
  FilterMenu,
  Toolbar,
  ToolbarSearch,
  ToolbarSpacer,
} from '@/components/shared/toolbar'
import type { MemoryKind } from '@/integrations/studio-api'
import { useDebouncedText } from '@/shared/debounced-text'
import { ScopePicker } from '../../scope-picker'
import { KIND_META, KIND_ORDER, type MemoryToolbarProps, TAB_LABEL, toggleKind } from './lib'

export function MemoryToolbar({ view }: MemoryToolbarProps) {
  const { search, update, tab, filter, inScope } = view
  // Notes of an organization that is not the reader's were never read, which is not zero.
  const isCounted = view.isKnown && view.canWrite
  const isBare = isCounted && tab !== 'activity' && !view.isFiltered && inScope[tab].length === 0
  const [draft, setDraft] = useDebouncedText(search.q ?? '', (q) => update({ q: q || undefined }))
  const toggle = (kind: MemoryKind) => update({ kind: toggleKind(search.kind, kind) })
  const countOf = (kind: MemoryKind) =>
    tab === 'activity' || !isCounted
      ? undefined
      : inScope[tab].filter((note) => note.kind === kind).length

  return (
    <Toolbar>
      <ScopePicker />
      <PageTabs
        label="Which notes"
        placement="toolbar"
        items={[
          {
            key: 'active',
            label: TAB_LABEL.active,
            count: isCounted ? inScope.active.length : undefined,
            isActive: tab === 'active',
            onSelect: () => update({ tab: undefined }),
          },
          {
            key: 'retired',
            label: TAB_LABEL.retired,
            count: isCounted ? inScope.retired.length : undefined,
            isActive: tab === 'retired',
            onSelect: () => update({ tab: 'retired' }),
          },
          {
            key: 'activity',
            label: 'Activity',
            isActive: tab === 'activity',
            onSelect: () => update({ tab: 'activity' }),
          },
        ]}
      />
      {!isBare && (
        <>
          <FilterMenu
            label="Kind"
            icon={IconTags}
            isOnly
            options={KIND_ORDER.map((kind) => ({
              value: kind,
              label: KIND_META[kind].plural,
              count: countOf(kind),
            }))}
            selected={filter.kinds}
            onToggle={(kind) => toggle(kind as MemoryKind)}
          />
          <ClearFilters
            isShown={view.isFiltered}
            onClear={() => update({ kind: undefined, q: undefined })}
          />
          <ToolbarSpacer />
          <ToolbarSearch value={draft} onValueChange={setDraft} placeholder="Text, path, person…" />
        </>
      )}
    </Toolbar>
  )
}
