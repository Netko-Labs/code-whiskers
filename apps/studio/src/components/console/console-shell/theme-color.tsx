import { useTheme } from '@code-whiskers/ui/components/theme'
import { THEME_COLOR } from './lib'

/** What a phone's browser, or the window of the installed app, draws above the page. */
export function ThemeColor() {
  const { resolvedTheme } = useTheme()
  if (!resolvedTheme) return null
  return (
    <meta name="theme-color" content={THEME_COLOR[resolvedTheme === 'light' ? 'light' : 'dark']} />
  )
}
