import { Button } from '@code-whiskers/ui/components/button'
import { ConfirmAction } from '../../shared/confirm-dialog'
import { SettingsRows, SettingsSection } from '../../shared/settings-ui'
import { InstallationRow } from './installation-row'
import { APPROVE_CONSEQUENCE, type InstallationListProps, waitingState } from './lib'

/** Anyone on GitHub can install the App, so an account counts only once someone here says so. */
export function WaitingInstallations({ installations, decision }: InstallationListProps) {
  return (
    <SettingsSection
      title="Waiting for approval"
      description="Someone installed the GitHub App on these. Nothing in them is read or reviewed until a member approves."
    >
      <SettingsRows label="Waiting for approval">
        {installations.map((installation) => (
          <InstallationRow
            key={installation.installationId}
            installation={installation}
            status={waitingState(installation)}
          >
            <Button
              size="sm"
              variant="ghost"
              className="max-sm:-ml-2.75"
              aria-label={`Ignore ${installation.login}`}
              onClick={() => decision.refuse(installation)}
            >
              Ignore
            </Button>
            <ConfirmAction
              trigger={
                <Button size="sm" variant="outline" aria-label={`Approve ${installation.login}`}>
                  Approve
                </Button>
              }
              title={`Approve ${installation.login}?`}
              confirmLabel="Approve"
              isDestructive={false}
              onConfirm={() => decision.approve(installation)}
            >
              {APPROVE_CONSEQUENCE}
            </ConfirmAction>
          </InstallationRow>
        ))}
      </SettingsRows>
    </SettingsSection>
  )
}
