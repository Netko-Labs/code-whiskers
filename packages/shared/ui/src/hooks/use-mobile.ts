import { useSyncExternalStore } from 'react'

const MOBILE_QUERY = '(width < 48rem)'

const subscribe = (onChange: () => void): (() => void) => {
  const query = window.matchMedia(MOBILE_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

const readIsMobile = (): boolean => window.matchMedia(MOBILE_QUERY).matches

/** True on the first client render already, so a phone never mounts the desktop layout to drop it. */
export function useIsMobile(): boolean {
  return useSyncExternalStore(subscribe, readIsMobile, () => false)
}
