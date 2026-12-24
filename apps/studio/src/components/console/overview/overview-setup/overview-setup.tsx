import { buttonVariants } from '@code-whiskers/ui/components/button'
import { IconArrowRight } from '@tabler/icons-react'
import { EnsoGauge, StateRing } from '@/components/shared/status'
import {
  SetupLink,
  SetupStepLink,
  setupProgressOf,
  useSetupSteps,
} from '../../shared/setup-checklist'

/** A fresh instance: no numbers to show yet, so the one next step is the whole page. */
export function OverviewSetup() {
  const steps = useSetupSteps()
  const progress = setupProgressOf(steps)
  const next = progress.next[0]

  return (
    <div className="mx-auto flex w-full max-w-[560px] animate-enter-up flex-col gap-8 py-6">
      <header className="flex items-center gap-5">
        <EnsoGauge
          value={progress.done / progress.total}
          size={76}
          label={`${progress.done} of ${progress.total} steps done`}
        >
          {progress.done}/{progress.total}
        </EnsoGauge>
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="m-0 text-balance font-semibold text-foreground text-heading">
            Nothing has arrived yet.
          </h1>
          <p className="m-0 text-pretty text-muted-foreground text-ui">
            The first review or error turns this page into your overview.
          </p>
        </div>
      </header>
      <ol className="stagger -mx-2 m-0 flex list-none flex-col gap-0.5 p-0">
        {steps.map((step) => (
          <li key={step.step}>
            {step === next ? (
              <div className="my-1.5 flex items-start gap-2.5 rounded-lg bg-card px-2 py-2.5 text-ui ring-1 ring-border max-sm:flex-wrap">
                <StateRing state="open" label="Next" className="mt-0.5" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 max-sm:basis-[80%]">
                  <span className="font-medium text-foreground">{step.step}</span>
                  <span className="text-pretty text-muted-foreground">{step.how}</span>
                </span>
                {step.link && (
                  <SetupLink
                    link={step.link}
                    className={buttonVariants({ size: 'sm', className: 'max-sm:ml-[26px]' })}
                  >
                    {step.action}
                    <IconArrowRight data-icon="inline-end" />
                  </SetupLink>
                )}
              </div>
            ) : (
              <SetupStepLink step={step} />
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
