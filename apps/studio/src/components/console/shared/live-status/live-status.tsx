import { cn } from '@code-whiskers/ui/lib/utils'
import { LiveDot } from '@/components/shared/status'
import { useIsLive } from './hooks/use-is-live'
import type { LiveStatusProps } from './types'

/** Says "Live" only while changes are really arriving. Why they are not is the shell's to say. */
export function LiveStatus({ label, className }: LiveStatusProps) {
  const isLive = useIsLive()

  return (
    <span role="status" className={cn('inline-flex', className)}>
      {isLive && <LiveDot label={label} />}
    </span>
  )
}
