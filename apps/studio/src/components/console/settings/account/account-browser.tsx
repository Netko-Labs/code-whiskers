import { Button } from '@code-whiskers/ui/components/button'
import { useTheme } from '@code-whiskers/ui/components/theme'
import { Shortcut } from '@/components/shared/kbd'
import { SettingRow } from '@/components/shared/page'
import { endSession } from '@/integrations/auth'
import { useMotionPreference } from '@/shared/motion'
import { useConsoleStore } from '../../use-console-store'
import { Segmented, SettingsSection } from '../shared/settings-ui'
import { MOTION_CHOICES, THEME_CHOICES } from './lib'

/** Kept by the browser, not by studio: theme via next-themes, motion as `data-motion` on <html>. */
export function AccountBrowser() {
  const { theme, setTheme } = useTheme()
  const motion = useMotionPreference()

  return (
    <SettingsSection title="This browser" description="Other browsers and devices keep their own.">
      <SettingRow label="Theme" className="px-0">
        <Segmented
          label="Theme"
          value={THEME_CHOICES.find((choice) => choice.value === theme)?.value ?? 'system'}
          options={THEME_CHOICES}
          onValueChange={setTheme}
        />
      </SettingRow>
      <SettingRow
        label="Motion"
        description={
          motion.isSystemReduced
            ? 'Your system asks for less motion, so the console is already still'
            : 'Reduced means nothing moves and changes appear at once'
        }
        className="px-0"
      >
        <Segmented
          label="Motion"
          value={motion.preference}
          options={MOTION_CHOICES}
          onValueChange={motion.setPreference}
        />
      </SettingRow>
      <SettingRow
        label="Keyboard shortcuts"
        description="Every key, from any page"
        className="px-0"
      >
        <Button
          size="sm"
          variant="outline"
          onClick={() => useConsoleStore.getState().setShortcutsOpen(true)}
        >
          Show <Shortcut keys={['?']} />
        </Button>
      </SettingRow>
      <SettingRow
        label="Session"
        description="Signing out ends it here. Your other browsers and your API keys keep working."
        className="px-0"
      >
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            void endSession().catch((error: Error) =>
              useConsoleStore.getState().flash(error.message),
            )
          }
        >
          Sign out
        </Button>
      </SettingRow>
    </SettingsSection>
  )
}
