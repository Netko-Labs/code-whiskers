import { useStoredMotion } from '@/shared/motion'
import { useGithubSync } from '../../../shared/console-data'
import { useOutageWatch } from '../../../shared/outage'
import { usePageFocus } from '../../../shared/page-focus'
import { useGlobalShortcuts } from './use-global-shortcuts'
import { useNavPreference } from './use-nav-preference'
import { usePagesAtHand } from './use-pages-at-hand'

/** Everything the shell starts once per console session. */
export function useShellEffects(): void {
  useNavPreference()
  useStoredMotion()
  useGlobalShortcuts()
  usePageFocus()
  useGithubSync()
  useOutageWatch()
  usePagesAtHand()
}
