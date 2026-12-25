import type { AlertRule } from '@/integrations/alerts-api'
import { destinationTrouble, type Integration } from '@/integrations/studio-api'
import { ruleDestinations } from '../../shared/rule-names'
import type { Aftermath, DestinationEntry } from './types'
import { NAMES_SHOWN } from './values'

/** The failing ones first, then by name: a list of places is looked up, not read. */
export const byTrouble = (a: Integration, b: Integration): number =>
  Number(Boolean(destinationTrouble(b))) - Number(Boolean(destinationTrouble(a))) ||
  a.name.localeCompare(b.name)

export function entriesOf(
  destinations: Integration[],
  rules: AlertRule[] | undefined,
): DestinationEntry[] {
  return destinations.map((destination) => ({
    destination,
    rules: rules?.filter((rule) => ruleDestinations(rule, [destination]).length > 0),
  }))
}

/** What deleting a destination does to the rules that tell it. */
export function aftermathOf(
  { destination, rules }: DestinationEntry,
  destinations: Integration[],
): Aftermath | undefined {
  if (!rules) return undefined
  const others = destinations.filter(({ id }) => id !== destination.id)
  const isLeftWithSomeone = (rule: AlertRule) => ruleDestinations(rule, others).length > 0
  return {
    silenced: rules.filter((rule) => !isLeftWithSomeone(rule)).map(({ name }) => name),
    others: rules.filter(isLeftWithSomeone).map(({ name }) => name),
  }
}

/** The first few names, and how many more there are when one line would not hold the rest. */
export function shortened(names: string[]): { shown: string[]; more: number } {
  const more = names.length - NAMES_SHOWN
  return more > 1 ? { shown: names.slice(0, NAMES_SHOWN), more } : { shown: names, more: 0 }
}
