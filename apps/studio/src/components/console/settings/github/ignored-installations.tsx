import { Button } from '@code-whiskers/ui/components/button'
import { formatNames } from '@/shared/format-names'
import { ConfirmAction } from '../../shared/confirm-dialog'
import { Fold, SettingsRows } from '../../shared/settings-ui'
import { accountKind } from '../shared/installations'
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
              confirmLabel="Approve"
              isDestructive={false}
              onConfirm={() => decision.approve(installation)}
            >
              {APPROVE_CONSEQUENCE}
            </ConfirmAction>
          </InstallationRow>
        ))}
      </SettingsRows>
    </Fold>
  )
}
