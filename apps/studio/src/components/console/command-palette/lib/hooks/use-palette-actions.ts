import { useTheme } from '@code-whiskers/ui/components/theme'
import {
  IconBellPlus,
  IconKeyboard,
  IconLayoutSidebar,
  IconLogout,
  IconMoon,
  IconPlus,
  IconSun,
} from '@tabler/icons-react'
import { useMemo } from 'react'
import { hasSidebar } from '../../../lib'
import { useConsoleScope, useForeignOwner } from '../../../shared/console-scope'
import { signOutOrSay } from '../../../shared/sign-out'
import { useConsoleStore } from '../../../use-console-store'
import type { PaletteCommand } from '../types'
import { goShortcut } from '../utils'

/** What works from any page; what this window has no room for is left out. */
export function usePaletteActions(isOpen: boolean): PaletteCommand[] {
  const owner = useForeignOwner(useConsoleScope())
  const { resolvedTheme, setTheme } = useTheme()

  return useMemo(() => {
    const isDark = resolvedTheme === 'dark'
    const actions: Omit<PaletteCommand & { icon: typeof IconPlus }, 'group'>[] = [
      {
        id: 'action:new-project',
        label: 'New project',
        icon: IconPlus,
        keywords: ['create', 'add', 'dsn', 'sentry', 'setup'],
        shortcut: goShortcut('New project'),
        target: { to: '/console/projects/new' },
      },
      {
        id: 'action:new-alert-rule',
        label: 'New alert rule',
        icon: IconBellPlus,
        keywords: ['create', 'add', 'notify', 'slack', 'discord', 'webhook'],
        target: { to: '/console/alerts/new' },
      },
      {
        id: 'action:theme',
        label: isDark ? 'Switch to light theme' : 'Switch to dark theme',
        icon: isDark ? IconSun : IconMoon,
        keywords: ['appearance', 'mode'],
        target: { act: () => setTheme(isDark ? 'light' : 'dark') },
      },
      ...(isOpen && hasSidebar()
        ? [
            {
              id: 'action:sidebar',
              label: 'Fold or unfold the sidebar',
              icon: IconLayoutSidebar,
              keywords: ['collapse', 'expand', 'toggle', 'navigation'],
              shortcut: ['['],
              target: { act: () => useConsoleStore.getState().toggleNav() },
            },
          ]
        : []),
      {
        id: 'action:shortcuts',
        label: 'Keyboard shortcuts',
        icon: IconKeyboard,
        keywords: ['keys', 'help'],
        shortcut: ['?'],
        target: { act: () => useConsoleStore.getState().setShortcutsOpen(true) },
      },
      {
        id: 'action:sign-out',
        label: 'Sign out',
        icon: IconLogout,
        keywords: ['log out', 'logout', 'account', 'session'],
        target: { act: () => void signOutOrSay() },
      },
    ]
    return actions
      .filter(({ id }) => id !== 'action:new-alert-rule' || !owner)
      .map((action): PaletteCommand => ({ ...action, group: 'Actions' }))
  }, [resolvedTheme, setTheme, isOpen, owner])
}
