import { IconTags } from '@tabler/icons-react'
import { PageTabs } from '@/components/shared/page'
import {
  ClearFilters,
  FilterMenu,
  Toolbar,
  ToolbarSearch,
  ToolbarSpacer,
} from '@/components/shared/toolbar'
import type { MemoryKind, MemoryNote } from '@/integrations/studio-api'
import { useDebouncedText } from '@/shared/debounced-text'
import { ScopePicker } from '../../scope-picker'
import {
  isShown,
  KIND_META,
  KIND_ORDER,
  type MemoryToolbarProps,
  TAB_LABEL,
  toggleKind,
} from './lib'

export function MemoryToolbar({ view }: MemoryToolbarProps) {
  const { search, update, tab, filter, inScope } = view
  // Notes of an organization that is not the reader's were never read, which is not zero.
  const isCounted = view.isKnown && view.canWrite
  const isBare = isCounted && tab !== 'activity' && !view.isFiltered && inScope[tab].length === 0
  const [draft, setDraft] = useDebouncedText(search.q ?? '', (q) => update({ q: q || undefined }))
  const toggle = (kind: MemoryKind) => update({ kind: toggleKind(search.kind, kind) })
  const countOf = (notes: MemoryNote[], kinds = filter.kinds) =>
    isCounted ? notes.filter((note) => isShown(note, { ...filter, kinds })).length : undefined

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
            count: countOf(inScope.active),
            isActive: tab === 'active',
            onSelect: () => update({ tab: undefined }),
          },
          {
            key: 'retired',
            label: TAB_LABEL.retired,
            count: countOf(inScope.retired),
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
              count: tab === 'activity' ? undefined : countOf(inScope[tab], [kind]),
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
