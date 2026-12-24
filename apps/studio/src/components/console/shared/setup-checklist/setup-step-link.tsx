import { IconArrowRight } from '@tabler/icons-react'
import { StateRing } from '@/components/shared/status'
import type { SetupStepLinkProps } from './lib'
import { SetupLink } from './setup-link'

const ROW = 'flex items-center gap-2.5 rounded-md px-2 py-1.5 text-ui'

/** One step: done, or with nowhere to go yet, is words; the rest open where they get done. */
export function SetupStepLink({ step }: SetupStepLinkProps) {
  const words = (
    <>
      {step.isDone ? (
        <StateRing state="closed" tone="resolved" label="Done" />
      ) : (
        <StateRing state="open" label={step.isKnown ? 'To do' : 'Not checked'} />
      )}
      <span className="min-w-0 flex-1 truncate">{step.step}</span>
    </>
  )
  if (step.isDone || !step.link) {
    return <span className={`${ROW} text-muted-foreground`}>{words}</span>
  }

  return (
    <SetupLink
      link={step.link}
      title={step.how}
      className={`${ROW} group focus-ring transition-colors hover:bg-surface-hover`}
    >
      {words}
      <IconArrowRight
        className="size-3.5 shrink-0 text-faint transition-colors group-hover:text-foreground"
        stroke={1.75}
      />
    </SetupLink>
  )
}
