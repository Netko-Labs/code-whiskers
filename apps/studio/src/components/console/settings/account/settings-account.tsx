import { SettingsPage } from '../../shared/settings-ui'
import { AccountBrowser } from './account-browser'
import { AccountProfile } from './account-profile'
import { AccountSessions } from './account-sessions'

export function SettingsAccount() {
  return (
    <SettingsPage>
      <AccountProfile />
      <AccountBrowser />
      <AccountSessions />
    </SettingsPage>
  )
}
