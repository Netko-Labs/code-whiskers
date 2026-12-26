import { useEffect } from 'react'
import { restoreSingleKeys } from '../utils'

/** Restores the setting, and follows it when another tab changes it: letters act in every one. */
export function useStoredSingleKeys(): void {
  useEffect(() => {
    restoreSingleKeys()
    window.addEventListener('storage', restoreSingleKeys)
    return () => window.removeEventListener('storage', restoreSingleKeys)
  }, [])
}
