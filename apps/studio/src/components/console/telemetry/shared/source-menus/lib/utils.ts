import type { MenuOption } from '@/components/shared/toolbar'
import type { WhiskersService } from '@/integrations/whiskers'
import type { SourceSignal, Sources } from './types'
import { MAX_SOURCES, NOBODY_REPORTED, ONLY_BUSIEST, SOURCES_FAILED } from './values'

export function environmentsOf(services: WhiskersService[]): MenuOption[] {
  const names = new Set(services.flatMap((service) => service.environments))
  return [...names].sort().map((name) => ({ value: name, label: name }))
}

/** Busiest service first; environments of the chosen one, or of all of them. */
export function sourcesOf(
  services: WhiskersService[],
  signal: SourceSignal,
  chosen: string | undefined,
): Sources {
  const reporting = services.filter((service) => service[signal] > 0)
  const inQuestion = reporting.filter((service) => !chosen || service.service === chosen)
  return {
    services: reporting
      .map((service) => ({
        value: service.service,
        label: service.service,
        count: service[signal],
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    environments: environmentsOf(inQuestion),
  }
}

/** What the menu says under its choices: that there are none, or not all of them. */
export function sourcesNote(
  { data, isError }: { data: WhiskersService[] | undefined; isError: boolean },
  signal: SourceSignal,
): string | undefined {
  if (isError) return SOURCES_FAILED
  if (!data) return undefined
  if (data.length >= MAX_SOURCES) return ONLY_BUSIEST
  return data.some((service) => service[signal] > 0) ? undefined : NOBODY_REPORTED[signal]
}
