import { Panel } from '@/components/shared/page'
import { SetupStepLink, setupProgressOf, useSetupSteps } from '../../shared/setup-checklist'

export function InstanceSetup() {
  const steps = useSetupSteps()
  const progress = setupProgressOf(steps)

  return (
    <Panel
      title={<span id="setup">Setup</span>}
      description={
        progress.done === progress.total
          ? 'Everything is connected'
          : `${progress.done} of ${progress.total} done`
      }
      actions={
        <span className="font-mono text-2xs text-muted-foreground tabular-nums">
          {progress.percent}%
        </span>
      }
    >
      <div
        role="progressbar"
        aria-label="Setup progress"
        aria-valuenow={progress.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mb-3 h-1 overflow-hidden rounded-full bg-surface-subtle"
      >
        <div
          className="h-full rounded-full bg-foreground transition-[width] duration-slow ease-out-quart"
          style={{ width: `${progress.percent}%` }}
        />
      </div>
      <div className="stagger -mx-2 flex flex-col">
        {steps.map((step) => (
          <SetupStepLink key={step.step} step={step} />
        ))}
      </div>
    </Panel>
  )
}
