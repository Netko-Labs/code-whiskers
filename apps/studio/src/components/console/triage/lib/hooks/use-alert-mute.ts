import { useCallback } from 'react'
import type { AlertRule } from '@/integrations/alerts-api'
import { useRuleMute } from '../../../alerts/shared/rule-mute'
import { usePageKeydown } from '../../../shared/page-keys'

/** Muting is how an alert is dealt with, so it has the key that finishes everything else. */
export function useAlertMute(rule: AlertRule): () => void {
  const setMuted = useRuleMute()
  const mute = () => setMuted(rule, true)

  usePageKeydown(
    useCallback(
      (event) => {
        if (event.key.toLowerCase() !== 'e') return
        event.preventDefault()
        setMuted(rule, true)
      },
      [rule, setMuted],
    ),
    rule.state !== 'muted',
  )
  return mute
}
