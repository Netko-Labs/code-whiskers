import { useTheme } from '@code-whiskers/ui/components/theme'
import { useHydrated } from '@tanstack/react-router'
import { Segmented } from '@/components/shared/toolbar'
import { THEME_OPTIONS } from './values'

/** Only the browser knows the theme: until it is read nothing is chosen, rather than a wrong one. */
export function ThemeChoice() {
  const { theme, setTheme } = useTheme()
  const isKnown = useHydrated()

  return (
    <Segmented
      label="Theme"
      value={THEME_OPTIONS.find((option) => isKnown && option.value === theme)?.value}
      options={THEME_OPTIONS}
      onValueChange={setTheme}
    />
  )
}
