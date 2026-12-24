import { cn } from '@code-whiskers/ui/lib/utils'
import { IconServer2, IconTag, IconUser } from '@tabler/icons-react'
import { PageTabs } from '@/components/shared/page'
import {
  FilterMenu,
  SortMenu,
  TOOLBAR_BUTTON,
  TOOLBAR_BUTTON_ACTIVE,
  Toolbar,
  ToolbarSearch,
} from '@/components/shared/toolbar'
import { useDebouncedText } from '@/shared/debounced-text'
import { ScopePicker } from '../scope-picker'
import {
  DEFAULT_SORT,
  FACETS,
  ISSUE_TABS,
  type IssueListToolbarProps,
  SORT_OPTIONS,
  statusOf,
  useFilterOptions,
} from './lib'

/** One line when the list is wide; in the width of a phone the search moves up beside the scope. */
export function IssueListToolbar({ kind, search, update }: IssueListToolbarProps) {
  const options = useFilterOptions(search)
  const [draft, setDraft] = useDebouncedText(search.q ?? '', (q) => update({ q }))
  const status = statusOf(kind, search)

  return (
    <Toolbar className="static bg-transparent backdrop-blur-none">
      <ScopePicker className="@max-3xl/list:max-w-32" />
      {kind === 'issues' && (
        <PageTabs
          label="Status"
          placement="toolbar"
          className="@min-[60rem]/toolbar:mx-1.5"
          items={ISSUE_TABS.map((tab) => ({
            key: tab.status,
            label: tab.label,
            isActive: tab.status === status,
            onSelect: () => update({ status: tab.status }),
          }))}
        />
      )}
      {FACETS.map(({ key, label }) => (
        <FilterMenu
          key={key}
          label={label}
          icon={key === 'environment' ? IconServer2 : IconTag}
          options={options[key].values.map((value) => ({ value, label: value }))}
          selected={search[key] ? [search[key]] : []}
          onToggle={(value) => update({ [key]: search[key] === value ? undefined : value })}
          emptyText={options[key].emptyText}
          className="@max-3xl/list:order-2"
        />
      ))}
      <button
        type="button"
        aria-pressed={!!search.mine}
        title="Issues assigned to you"
        onClick={() => update({ mine: search.mine ? undefined : '1' })}
        className={cn(
          TOOLBAR_BUTTON,
          search.mine && TOOLBAR_BUTTON_ACTIVE,
          '@max-3xl/list:order-2',
        )}
      >
        <IconUser className="size-3.5" stroke={1.75} />
        Mine
      </button>
      <ToolbarSearch
        value={draft}
        onValueChange={setDraft}
        placeholder="Message or file…"
        className="@max-3xl/list:order-1 ml-auto w-auto max-w-60 grow basis-36 @max-3xl/list:max-w-none @max-3xl/list:[&_kbd]:hidden"
      />
      <SortMenu
        value={search.sort ?? DEFAULT_SORT}
        options={SORT_OPTIONS}
        onValueChange={(sort) => update({ sort })}
        className="@max-3xl/list:order-1 @max-6xl/list:[&>span]:sr-only"
      />
    </Toolbar>
  )
}
