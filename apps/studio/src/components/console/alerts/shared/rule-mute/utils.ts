import type { AlertRule } from '@/integrations/alerts-api'

/** What a rule becomes when nobody mutes it. Told to everyone and heard by no one, it waits. */
export const stateOnceArmed = ({
  notifyAll,
  destinationCount,
}: Pick<AlertRule, 'notifyAll' | 'destinationCount'>): 'armed' | 'waiting' =>
  notifyAll && destinationCount === 0 ? 'waiting' : 'armed'

export function changeNotice(name: string, state: AlertRule['state']): string {
  if (state === 'muted') return `${name} muted until you arm it`
  return state === 'waiting' ? `${name} waits for a destination` : `${name} armed`
}
