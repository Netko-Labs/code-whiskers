import { useEffect } from 'react'
import type { KeydownHandler, PointerDownHandler, VisibilityHandler } from '../types'
import { unlessSilenced } from '../utils'

export function useDocumentKeydown(handler: KeydownHandler, enabled = true) {
  useEffect(() => {
    if (!enabled) return

    const onKeydown = unlessSilenced(handler)
    document.addEventListener('keydown', onKeydown)
    return () => {
      document.removeEventListener('keydown', onKeydown)
    }
  }, [enabled, handler])
}

export function useDocumentPointerDown(handler: PointerDownHandler, enabled = true) {
  useEffect(() => {
    if (!enabled) return

    document.addEventListener('pointerdown', handler)
    return () => {
      document.removeEventListener('pointerdown', handler)
    }
  }, [enabled, handler])
}

export function useSyncOnVisible(handler: VisibilityHandler, enabled = true) {
  useEffect(() => {
    if (!enabled) return

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        handler()
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [enabled, handler])
}
