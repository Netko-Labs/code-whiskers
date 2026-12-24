import { SettingsGroup } from '../../../shared/settings-ui'
import { SetupStepLink, useSetupSteps } from '../../../shared/setup-checklist'

/** What a new instance still lacks; gone once nothing is. What nobody could check is not listed. */
export function InstanceSetup() {
  const steps = useSetupSteps().filter((step) => step.isKnown && !step.isDone)
  if (steps.length === 0) return null

  return (
    <div id="setup" className="scroll-mt-8">
      <SettingsGroup
        title="Left to set up"
        description="Each step opens where it is done. None of them is required to use the rest."
      >
        <div className="-mx-2 flex flex-col pt-1.5">
          {steps.map((step) => (
            <SetupStepLink key={step.step} step={step} />
          ))}
        </div>
      </SettingsGroup>
    </div>
  )
}
