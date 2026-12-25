import { CatExpression } from '@code-whiskers/ui/brand'
import { usePrefersReducedMotion } from '@/shared/motion'
import { type StandaloneHeadingProps, useStandaloneTab } from './lib'

export function StandaloneHeading({ expression, title, children }: StandaloneHeadingProps) {
  const isReduced = usePrefersReducedMotion()
  useStandaloneTab(title)

  return (
    <div className="flex items-start gap-6 max-sm:flex-col max-sm:gap-4">
      <CatExpression
        expression={expression}
        animated={!isReduced}
        size={96}
        crop
        ink="var(--foreground)"
        paper="var(--background)"
        className="shrink-0"
        label=""
      />
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="m-0 text-balance font-semibold text-foreground text-heading">{title}</h1>
        {children}
      </div>
    </div>
  )
}
