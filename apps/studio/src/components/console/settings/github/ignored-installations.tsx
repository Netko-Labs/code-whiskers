import { Button } from '@code-whiskers/ui/components/button'
import { formatNames } from '@/shared/format-names'
import { accountKind } from '../shared/installations'
import { ConfirmAction, Fold, SettingsRows } from '../shared/settings-ui'
import { InstallationRow } from './installation-row'
import { APPROVE_CONSEQUENCE, type InstallationListProps } from './lib'

export function IgnoredInstallations({ installations, decision }: InstallationListProps) {
  return (
    <Fold label="Ignored accounts" summary={formatNames(installations.map(({ login }) => login))}>
      <SettingsRows label="Ignored accounts">
        {installations.map((installation) => (
          <InstallationRow
            key={installation.installationId}
            installation={installation}
            status={{
              state: 'dashed',
              tone: 'neutral',
              text: `Ignored · ${accountKind(installation).toLowerCase()}`,
            }}
          >
            <ConfirmAction
              trigger={
                <Button size="sm" variant="outline" aria-label={`Approve ${installation.login}`}>
                  Approve
                </Button>
              }
              title={`Approve ${installation.login}?`}
              description={APPROVE_CONSEQUENCE}
              confirmLabel="Approve"
              onConfirm={() => decision.approve(installation)}
            />
          </InstallationRow>
        ))}
      </SettingsRows>
    </Fold>
  )
}
