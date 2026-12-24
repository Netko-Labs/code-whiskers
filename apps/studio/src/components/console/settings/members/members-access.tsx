import { ExternalLink } from '@/components/shared/text-link'
import { SettingsRow, SettingsRows, SettingsSection } from '../../shared/settings-ui'
import { githubPeopleUrl } from '../lib'
import type { MembersAccessProps } from './lib'

/** There is no invite here: GitHub decides who belongs, and studio asks it every day. */
export function MembersAccess({ accounts }: MembersAccessProps) {
  return (
    <SettingsSection
      title="Adding and removing people"
      description="GitHub decides. Give someone access to a repository in one of these accounts and they get in when they sign in. Take it away and they are out within a day, and their API keys stop working."
    >
      <SettingsRows label="Accounts that give access">
        {accounts.map((account) => {
          const isOrganization = account.accountType === 'Organization'
          return (
            <SettingsRow key={account.installationId}>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium text-ui">{account.login}</span>
                <span className="text-2xs text-muted-foreground">
                  {isOrganization
                    ? 'Lets in everyone with access to one of its repositories'
                    : 'A personal account lets in only its owner'}
                </span>
              </span>
              {isOrganization && (
                <ExternalLink
                  href={githubPeopleUrl(account.login)}
                  className="shrink-0 font-medium text-ui"
                >
                  People
                </ExternalLink>
              )}
            </SettingsRow>
          )
        })}
      </SettingsRows>
    </SettingsSection>
  )
}
