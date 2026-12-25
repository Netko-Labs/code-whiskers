import type { Outage } from '../types'
import { useOutageStore } from './use-outage-store'

/** What is wrong with the servers behind every page, as far as anybody noticed. */
export function useOutage(): Outage | null {
  return useOutageStore((store) => store.outage)
}
