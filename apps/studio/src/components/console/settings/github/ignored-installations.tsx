import { formatNames } from '@/shared/format-names'
import { Fold, SettingsRows } from '../../shared/settings-ui'
import { accountKind } from '../shared/installations'
import { ApproveInstallation } from './approve-installation'
import { InstallationRow } from './installation-row'
import type { InstallationListProps } from './lib'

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
            <ApproveInstallation installation={installation} onApprove={decision.approve} />
          </InstallationRow>
        ))}
      </SettingsRows>
    </Fold>
  )
}
