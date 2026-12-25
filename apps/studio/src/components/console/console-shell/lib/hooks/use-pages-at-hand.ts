import { useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'
import { FETCH_PAGES_AFTER_MS } from '../constants'
import { fetchPages } from '../utils'

/**
 * A page's code is fetched when it is first opened, and the router answers a failed fetch with a
 * full load: while studio restarts, one click would trade the console for the browser's error page.
 */
export function usePagesAtHand(): void {
  const router = useRouter()

  useEffect(() => {
    const timer = setTimeout(() => fetchPages(router), FETCH_PAGES_AFTER_MS)
    return () => clearTimeout(timer)
  }, [router])
}
