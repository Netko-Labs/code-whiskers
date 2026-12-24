import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { installationSettingsUrl } from '../lib'
import { ConfirmAction, ExternalLink, SettingsRows, SettingsSection } from '../shared/settings-ui'
import { InstallationRow } from './installation-row'
import {
  canDisconnect,
  connectedState,
  DISCONNECT_CONSEQUENCE,
  type InstallationListProps,
} from './lib'

export function ConnectedInstallations({ installations, decision }: InstallationListProps) {
  return (
    <SettingsSection
      title="Connected accounts"
      description="Repositories, reviews and members all come from these."
    >
      <SettingsRows label="Connected accounts">
        {installations.map((installation) => (
          <InstallationRow
            key={installation.installationId}
            installation={installation}
            status={connectedState(installation)}
          >
            <div className="-mr-2.75 flex items-center">
              {canDisconnect(installation, installations) && (
                <ConfirmAction
                  trigger={
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Disconnect ${installation.login}`}
                      className="text-muted-foreground"
                    >
                      Disconnect
                    </Button>
                  }
                  title={`Disconnect ${installation.login}?`}
                  description={DISCONNECT_CONSEQUENCE}
                  confirmLabel="Disconnect"
                  isDestructive
                  onConfirm={() => decision.refuse(installation)}
                />
              )}
              {!installation.uninstalledAt && (
                <ExternalLink
                  href={installationSettingsUrl(installation)}
                  className={cn(
                    buttonVariants({ size: 'sm', variant: 'ghost' }),
                    'hover:no-underline',
                  )}
                >
                  Configure<span className="sr-only"> {installation.login}</span>
                </ExternalLink>
              )}
            </div>
          </InstallationRow>
        ))}
      </SettingsRows>
    </SettingsSection>
  )
}
