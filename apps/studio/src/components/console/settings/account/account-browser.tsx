import { Button } from '@code-whiskers/ui/components/button'
import { Switch } from '@code-whiskers/ui/components/switch'
import { Shortcut } from '@/components/shared/kbd'
import { SettingRow } from '@/components/shared/page'
import { Segmented } from '@/components/shared/toolbar'
import { useMotionPreference } from '@/shared/motion'
import { useSingleKeys } from '@/shared/single-keys'
import { SettingsSection } from '../../shared/settings-ui'
import { ThemeChoice } from '../../shared/theme-choice'
import { useConsoleStore } from '../../use-console-store'
import { MOTION_CHOICES } from './lib'

/** Kept by the browser, not by studio: theme via next-themes, the others as attributes of <html>. */
export function AccountBrowser() {
  const motion = useMotionPreference()
  const singleKeys = useSingleKeys()

  return (
    <SettingsSection title="This browser" description="Other browsers and devices keep their own.">
      <SettingRow label="Theme">
        <ThemeChoice />
      </SettingRow>
      <SettingRow
        label="Motion"
        description={
          motion.isSystemReduced
            ? 'Your system asks for less motion, so the console is already still'
            : 'Reduced means nothing moves and changes appear at once'
        }
      >
        <Segmented
          label="Motion"
          value={motion.preference}
          options={MOTION_CHOICES}
          onValueChange={motion.setPreference}
        />
      </SettingRow>
      <SettingRow
        label="Single-key shortcuts"
        description="Letters and signs act on the page while no field has the focus. Turn them off if speech input presses them by accident."
        htmlFor="single-keys"
      >
        <Switch id="single-keys" checked={singleKeys.isOn} onCheckedChange={singleKeys.setOn} />
      </SettingRow>
      <SettingRow label="Keyboard shortcuts" description="Every key, from any page">
        <Button
          size="sm"
          variant="outline"
          onClick={() => useConsoleStore.getState().setShortcutsOpen(true)}
        >
          Show <Shortcut keys={['?']} />
        </Button>
      </SettingRow>
    </SettingsSection>
  )
}
