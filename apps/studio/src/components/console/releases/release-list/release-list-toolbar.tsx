import { IconServer2 } from '@tabler/icons-react'
import { PageTabs } from '@/components/shared/page'
import {
  ClearFilters,
  FilterChips,
  FilterMenu,
  Toolbar,
  ToolbarSearch,
  ToolbarSpacer,
} from '@/components/shared/toolbar'
import { useDebouncedText } from '@/shared/debounced-text'
import { ScopePicker } from '../../scope-picker'
import {
  hasFilters,
  listOf,
  NO_RELEASE_FILTERS,
  type ReleaseListToolbarProps,
  toggled,
} from './lib'

export function ReleaseListToolbar({
  search,
  update,
  environments,
  projectName,
}: ReleaseListToolbarProps) {
  const [draft, setDraft] = useDebouncedText(search.q ?? '', (q) => update({ q: q || undefined }))
  const chosen = listOf(search.environment)
  const names = [...new Set([...environments, ...chosen])]
  const projects = listOf(search.project)

  return (
    <Toolbar>
      <ScopePicker />
      <PageTabs
        label="Which releases"
        placement="toolbar"
        items={[
          {
            key: 'all',
            label: 'All',
            isActive: !search.show,
            onSelect: () => update({ show: undefined }),
          },
          {
            key: 'open',
            label: 'With open issues',
            isActive: search.show === 'open',
            onSelect: () => update({ show: 'open' }),
          },
        ]}
      />
      {(names.length > 1 || chosen.length > 0) && (
        <FilterMenu
          label="Environment"
          icon={IconServer2}
          isOnly
          options={names.map((name) => ({ value: name, label: name }))}
          selected={chosen}
          onToggle={(name) => update({ environment: toggled(search.environment, name) })}
        />
      )}
      <ClearFilters isShown={hasFilters(search)} onClear={() => update(NO_RELEASE_FILTERS)} />
      <ToolbarSpacer />
      <ToolbarSearch value={draft} onValueChange={setDraft} placeholder="Version or commit…" />
      <FilterChips
        chips={projects.map((id) => ({
          key: id,
          label: 'Project',
          value: projectName(id),
          onRemove: () => update({ project: toggled(search.project, id) }),
        }))}
      />
    </Toolbar>
  )
}
