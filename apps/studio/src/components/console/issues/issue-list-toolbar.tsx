import { IconUser } from '@tabler/icons-react'
import { PageTabs } from '@/components/shared/page'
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
import { ScopePicker } from '../scope-picker'
import { errorLineOf } from '../shared/error-line'
import { shortRelease } from '../shared/issue-lifecycle'
import {
  DEFAULT_SORT,
  FACETS,
  ISSUE_TABS,
  type IssueListToolbarProps,
  isIssueSearchFiltered,
  NO_ISSUE_FILTERS,
  SORT_OPTIONS,
  statusOf,
  useFilterOptions,
} from './lib'

export function IssueListToolbar({ kind, search, update }: IssueListToolbarProps) {
  const options = useFilterOptions(search)
  const [draft, setDraft] = useDebouncedText(search.q ?? '', (q) => update({ q }), errorLineOf)
  const status = statusOf(kind, search)

  return (
    <Toolbar className="static bg-transparent backdrop-blur-none">
      <ScopePicker />
      {kind === 'issues' && (
        <PageTabs
          label="Status"
          placement="toolbar"
          items={ISSUE_TABS.map((tab) => ({
            key: tab.status,
            label: tab.label,
            isActive: tab.status === status,
            onSelect: () => update({ status: tab.status }),
          }))}
        />
      )}
      {FACETS.map(({ key, ...facet }) => (
        <FacetMenu
          key={key}
          {...facet}
          value={search[key]}
          options={options[key].values.map((value) => ({
            value,
            label: key === 'release' ? shortRelease(value) : value,
          }))}
          note={options[key].note}
          onChange={(value) => update({ [key]: value })}
        />
      ))}
      <FilterToggle
        label="Mine"
        icon={IconUser}
        title="Issues assigned to you"
        isOn={!!search.mine}
        onToggle={() => update({ mine: search.mine ? undefined : '1' })}
      />
      <ClearFilters
        isShown={isIssueSearchFiltered(search)}
        onClear={() => update(NO_ISSUE_FILTERS)}
      />
      <ToolbarSpacer />
      <ToolbarSearch value={draft} onValueChange={setDraft} placeholder="Message, file or id…" />
      <SortMenu
        value={search.sort ?? DEFAULT_SORT}
        options={SORT_OPTIONS}
        onValueChange={(sort) => update({ sort })}
      />
    </Toolbar>
  )
}
