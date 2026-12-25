import { IconUser } from '@tabler/icons-react'
import { PageTabs } from '@/components/shared/page'
import {
  ClearFilters,
  FilterToggle,
  Toolbar,
  ToolbarSearch,
  ToolbarSpacer,
} from '@/components/shared/toolbar'
import { useDebouncedText } from '@/shared/debounced-text'
import { ScopePicker } from '../../scope-picker'
import { isFiltered, NO_FILTERS, PULL_REQUEST_TABS, type PullRequestsPartProps } from './lib'

export function PullRequestsToolbar({ search, update, list }: PullRequestsPartProps) {
  const [draft, setDraft] = useDebouncedText(search.q ?? '', (q) => update({ q }))
  const { counts, viewerLogin } = list

  return (
    <Toolbar>
      <ScopePicker />
      <PageTabs
        label="State"
        placement="toolbar"
        items={PULL_REQUEST_TABS.map(({ state, label }) => ({
          key: state,
          label,
          count: counts?.[state],
          isActive: state === list.state,
          onSelect: () => update({ state: state === 'open' ? undefined : state }),
        }))}
      />
      {(viewerLogin || search.mine) && (
        <FilterToggle
          label="Mine"
          icon={IconUser}
          title="Pull requests you opened on GitHub"
          isOnly
          isOn={!!search.mine}
          onToggle={() => update({ mine: search.mine ? undefined : '1' })}
        />
      )}
      <ClearFilters isShown={isFiltered(search)} onClear={() => update(NO_FILTERS)} />
      <ToolbarSpacer />
      <ToolbarSearch
        value={draft}
        onValueChange={setDraft}
        placeholder="Title, number or branch…"
      />
    </Toolbar>
  )
}
