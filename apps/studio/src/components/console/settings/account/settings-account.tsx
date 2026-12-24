import { SettingsPage } from '../../shared/settings-ui'
import { AccountBrowser } from './account-browser'
import { AccountProfile } from './account-profile'

export function SettingsAccount() {
  return (
    <SettingsPage>
      <AccountProfile />
      <AccountBrowser />
    </SettingsPage>
  )
}
