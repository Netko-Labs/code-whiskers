import { useSyncExternalStore } from 'react'

function subscribe(): () => void {
  return () => {}
}

/** The server renders without an origin; the browser fills it in right after hydration. */
export function useOrigin(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => '',
  )
}
