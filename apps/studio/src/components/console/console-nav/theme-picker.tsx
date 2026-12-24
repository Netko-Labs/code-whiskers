import { useTheme } from '@code-whiskers/ui/components/theme'
import { SEGMENT, SEGMENTED } from '@/components/shared/toolbar'
import { THEME_OPTIONS } from './lib'

export function ThemePicker() {
  const { theme, setTheme } = useTheme()

  return (
    <div className="flex items-center justify-between gap-3 px-2 py-1.5">
      <span className="text-muted-foreground text-ui">Theme</span>
      <div role="radiogroup" aria-label="Theme" className={SEGMENTED}>
        {THEME_OPTIONS.map((option) => (
          <button
            type="button"
            role="radio"
            aria-checked={theme === option.value}
            key={option.value}
            onClick={() => setTheme(option.value)}
            className={SEGMENT}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
