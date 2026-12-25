import { Button } from '@code-whiskers/ui/components/button'
import { SettingRow } from '@/components/shared/page'
import { SettingsSection } from '../../shared/settings-ui'
import { signOutOrSay, signOutOthersOrSay } from '../../shared/sign-out'

export function AccountSessions() {
  return (
    <SettingsSection title="Signed in">
      <SettingRow
        label="This browser"
        description="Your other browsers and your API keys keep working"
      >
        <Button size="sm" variant="outline" onClick={() => void signOutOrSay()}>
          Sign out
        </Button>
      </SettingRow>
      <SettingRow
        label="Every other browser"
        description="For a device you lost. Revoke the API keys it held, too."
      >
        <Button size="sm" variant="outline" onClick={() => void signOutOthersOrSay()}>
          Sign out elsewhere
        </Button>
      </SettingRow>
    </SettingsSection>
  )
}
