import { usePrefersReducedMotion } from '@/shared/motion'
import { CAUSED_BY, errorId, headlineOf, type IssueCauseProps } from '../lib'

/** What started it, when the title is only what wrapped it. A press goes to its own stack. */
export function IssueCause({ cause }: IssueCauseProps) {
  const isReduced = usePrefersReducedMotion()
  const headline = headlineOf(cause.error, '')
  const goToStack = () => {
    const target = document.getElementById(errorId(cause.index))
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start', behavior: isReduced ? 'auto' : 'smooth' })
  }

  return (
    <button
      type="button"
      title={headline}
      onClick={goToStack}
      className="group focus-ring tap-area rounded-sm text-left"
    >
      <span className="line-clamp-2 break-words">
        {CAUSED_BY}{' '}
        <span className="font-medium text-foreground underline-offset-4 group-hover:underline">
          {headline}
        </span>
      </span>
    </button>
  )
}
