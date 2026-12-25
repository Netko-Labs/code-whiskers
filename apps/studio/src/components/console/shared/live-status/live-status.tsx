import { LiveDot } from '@/components/shared/status'
import { useIsLive } from './hooks/use-is-live'

/** Says "Live" only while changes are really arriving. Why they are not is the shell's to say. */
export function LiveStatus() {
  const isLive = useIsLive()

  return (
    <span role="status" className="inline-flex">
      {isLive && <LiveDot />}
    </span>
  )
}
