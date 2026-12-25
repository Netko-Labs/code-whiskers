import { NAV_GROUPS, NAV_PRIMARY } from '../shared/console-data'
import { ConsoleNavGroup } from './console-nav-group'
import { ConsoleNavItem } from './console-nav-item'
import { ConsoleNavProjects } from './console-nav-projects'
import { countFor, useCollapsedGroups, useCurrentInView, useNavCounts } from './lib'

/** Every door in the console, once: the sidebar and the phone's More sheet both render it. */
export function ConsoleNavList() {
  const counts = useNavCounts()
  const groups = useCollapsedGroups()
  const listRef = useCurrentInView()
  const renderGroup = (group: (typeof NAV_GROUPS)[number]) => (
    <ConsoleNavGroup
      key={group.label}
      group={group}
      counts={counts}
      isCollapsed={groups.collapsed.has(group.label)}
      onToggle={() => groups.toggle(group.label)}
    />
  )

  return (
    <div ref={listRef} className="flex flex-col gap-4">
      <div className="flex flex-col gap-px">
        {NAV_PRIMARY.map((item) => (
          <ConsoleNavItem key={item.label} item={item} count={countFor(counts, item)} />
        ))}
      </div>
      {NAV_GROUPS.slice(0, 3).map(renderGroup)}
      <ConsoleNavProjects {...groups} />
      {NAV_GROUPS.slice(3).map(renderGroup)}
    </div>
  )
}
