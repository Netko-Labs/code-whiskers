import { IconChevronRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { StateRing } from '@/components/shared/status'
import { projectScopeValue } from '../../shared/console-scope'
import { signalRing } from '../../shared/ring-state'
import type { SignalRowProps } from './lib'

const ROW =
  'focus-ring-inset flex min-h-11 items-center gap-2 border-rule-soft border-b px-4 py-2 text-ui transition-colors duration-fast last:border-b-0 first:rounded-t-xl last:rounded-b-xl hover:bg-surface-hover sm:gap-3'

/** What came opens where it is listed; what never came opens the steps that send it. */
export function ProjectSignalRow({ projectId, row }: SignalRowProps) {
  const isMissing = row.at === null
  const content = (
    <>
      <StateRing {...signalRing(row.at ?? null)} label={undefined} />
      <span className="w-12 shrink-0 font-medium sm:w-14">{row.label}</span>
      <span className="min-w-0 flex-1 text-muted-foreground">{row.words}</span>
      <span className="shrink-0 text-muted-foreground">{isMissing ? 'Set up' : row.action}</span>
      <IconChevronRight className="size-3.5 shrink-0 text-faint" stroke={1.75} />
    </>
  )

  return isMissing ? (
    <Link
      to="/console/projects/$projectId/setup"
      params={{ projectId }}
      search={{ platform: row.platform }}
      className={ROW}
    >
      {content}
    </Link>
  ) : (
    <Link
      to="/console/$section"
      params={{ section: row.section }}
      search={{ tab: 0, scope: projectScopeValue(projectId) }}
      className={ROW}
    >
      {content}
    </Link>
  )
}
