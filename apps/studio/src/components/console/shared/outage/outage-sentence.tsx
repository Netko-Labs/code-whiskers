import { SaysWhy } from '@/components/shared/empty-state'
import { type OutageSentenceProps, silentParty, useOutage } from './lib'

/** A page's own words about an outage: a read that failed does not tell who was silent. */
export function OutageSentence({ so }: OutageSentenceProps) {
  return <SaysWhy>{`${silentParty(useOutage())}, so ${so}`}</SaysWhy>
}
