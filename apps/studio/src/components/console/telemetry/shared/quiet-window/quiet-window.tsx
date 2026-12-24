import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { OtlpSetup } from '../otlp-setup'
import {
  QUIET_COPY,
  type QuietWindowProps,
  quietDescription,
  quietTitle,
  useQuietWindow,
  widerPreset,
} from './lib'

const LINK = buttonVariants({ size: 'sm', variant: 'outline' })

/**
 * What a telemetry page says when there is nothing to list. The setup prompt is only for a scope
 * that never sent anything; a quiet hour says how far back the newest line is and goes there.
 */
export function QuietWindow({
  signal,
  search,
  fallback,
  isFiltered,
  onClear,
  onRange,
}: QuietWindowProps) {
  const { reason, retentionDays, projectId } = useQuietWindow(signal, isFiltered)
  const copy = QUIET_COPY[signal]

  if (!reason) return null
  if (reason.kind === 'never') {
    return <OtlpSetup title={copy.setupTitle} description={copy.setupDescription} />
  }

  const isFilteredOut = reason.kind === 'filtered'
  const preset =
    reason.kind === 'earlier' ? reason.preset : widerPreset(search, fallback, retentionDays)
  const widen = preset && (
    <Button
      size="sm"
      variant={isFilteredOut ? 'ghost' : 'outline'}
      onClick={() => onRange({ range: preset.key, from: undefined, to: undefined })}
    >
      Show the {preset.label.toLowerCase()}
    </Button>
  )
  const clear = (
    <Button size="sm" variant="outline" onClick={onClear}>
      Clear filters
    </Button>
  )
  const checkKey = projectId ? (
    <Link to="/console/projects/$projectId" params={{ projectId }} className={LINK}>
      Check the project's key
    </Link>
  ) : (
    <Link to="/console/projects" className={LINK}>
      Check the projects' keys
    </Link>
  )

  return (
    <EmptyState
      size={isFilteredOut ? 'inline' : 'page'}
      expression="sleeping"
      title={isFilteredOut ? `No ${copy.noun} match` : quietTitle(signal, search, fallback)}
      description={quietDescription(signal, reason, retentionDays)}
      action={isFilteredOut ? clear : reason.kind === 'expired' ? checkKey : widen}
      secondary={isFilteredOut && widen}
    />
  )
}
