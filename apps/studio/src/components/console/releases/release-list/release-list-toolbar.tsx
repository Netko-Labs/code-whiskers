import { IconServer2 } from '@tabler/icons-react'
import { PageTabs } from '@/components/shared/page'
import {
  FilterChips,
  FilterMenu,
  Toolbar,
  ToolbarSearch,
  ToolbarSpacer,
} from '@/components/shared/toolbar'
import { useDebouncedText } from '@/shared/debounced-text'
import { ScopePicker } from '../../scope-picker'
import { listOf, type ReleaseListToolbarProps, toggled } from './lib'

export function ReleaseListToolbar({
  search,
  update,
  environments,
  projectName,
}: ReleaseListToolbarProps) {
  const [draft, setDraft] = useDebouncedText(search.q ?? '', (q) => update({ q: q || undefined }))
  const chosen = listOf(search.environment)
  const names = [...new Set([...environments, ...chosen])]
  const chips = [
    ...listOf(search.project).map((id) => ({
      key: `project:${id}`,
      label: 'Project',
      value: projectName(id),
      onRemove: () => update({ project: toggled(search.project, id) }),
    })),
    ...chosen.map((name) => ({
      key: `environment:${name}`,
      label: 'Reached',
      value: name,
      onRemove: () => update({ environment: toggled(search.environment, name) }),
    })),
  ]

  return (
    <Toolbar>
      <ScopePicker />
      <PageTabs
        label="Which releases"
        placement="toolbar"
        className="@min-[60rem]/toolbar:mx-1.5"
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
      {names.length > 1 && (
        <FilterMenu
          label="Environment"
          icon={IconServer2}
          options={names.map((name) => ({ value: name, label: name }))}
          selected={chosen}
          onToggle={(name) => update({ environment: toggled(search.environment, name) })}
        />
      )}
      <FilterChips
        chips={chips}
        onClearAll={() => update({ project: undefined, environment: undefined })}
      />
      <ToolbarSpacer />
      <ToolbarSearch value={draft} onValueChange={setDraft} placeholder="Version or commit…" />
    </Toolbar>
  )
}
