import { useNavigate } from '@tanstack/react-router'
import { useCallback, useState } from 'react'
import { isCombo } from '@/components/shared/kbd'
import { isTyping, useDocumentKeydown } from '@/shared/dom-events'
import { GO_SEQUENCE_MS, GO_TARGETS, hasSidebar } from '../../../lib'
import { createJumpReader } from '../../../shared/page-keys'
import { useConsoleStore } from '../../../use-console-store'

/** ⌘K, `?`, `[` and `g` + key. Single keys stand down while typing or with a modifier held. */
export function useGlobalShortcuts(): void {
  const navigate = useNavigate()
  const [jumpPartOf] = useState(() => createJumpReader(GO_SEQUENCE_MS))

  const onKey = useCallback(
    (event: KeyboardEvent) => {
      const store = useConsoleStore.getState()
      if (isCombo(event, 'mod+k')) {
        event.preventDefault()
        if (!event.repeat) store.setPaletteOpen(!store.isPaletteOpen)
        return
      }
      if (isTyping(event.target) || store.isPaletteOpen || store.isShortcutsOpen) return
      if (isCombo(event, '[') && hasSidebar()) {
        event.preventDefault()
        if (!event.repeat) store.toggleNav()
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return

      if (event.key === '?') {
        event.preventDefault()
        store.setShortcutsOpen(true)
        return
      }
      const target =
        jumpPartOf(event) === 'target' &&
        GO_TARGETS.find((candidate) => isCombo(event, candidate.key))
      if (!target) return
      event.preventDefault()
      if ('bucket' in target) {
        void navigate({ to: '/console/triage/$bucket', params: { bucket: target.bucket } })
      } else {
        void navigate({ to: target.path })
      }
    },
    [navigate, jumpPartOf],
  )

  useDocumentKeydown(onKey)
}
