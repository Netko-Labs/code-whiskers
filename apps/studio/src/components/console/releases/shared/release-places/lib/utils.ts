import type { WhiskersReleaseEnvironment } from '@/integrations/whiskers'
import { formatAgo } from '@/shared/format-date'
import { MAX_NAMED_PLACES } from './constants'
import type { PlacesPhrase } from './types'

/** `production`, `production and staging`, `production, staging and 3 more`. */
export function nameList(names: string[], limit = MAX_NAMED_PLACES): string {
  const hidden = names.length - limit
  if (hidden > 0) return `${names.slice(0, limit).join(', ')} and ${hidden} more`
  return names.join(' and ')
}

/** What is known about one environment, and whether a deploy or only its events say so. */
export function placeEvidence(place: WhiskersReleaseEnvironment, now = new Date()): string {
  const deployed = place.deployedAt && `deployed ${formatAgo(place.deployedAt, now)}`
  if (place.isCurrent) {
    return `${place.name}: runs there now, ${deployed || 'going by its events'}`
  }
  if (deployed) return `${place.name}: ${deployed}, replaced since`
  return `${place.name}: sent events from there, a newer release does now`
}

/** Where a release runs, in words: the live places first, then the ones it has left. */
export function placesOf(environments: WhiskersReleaseEnvironment[]): PlacesPhrase[] {
  const phrase = (isLive: boolean): PlacesPhrase[] => {
    const places = environments.filter((place) => place.isCurrent === isLive)
    if (places.length === 0) return []
    const names = nameList(places.map((place) => place.name))
    return [
      {
        text: `${isLive ? 'Live in' : 'Was in'} ${names}`,
        isLive,
        detail: places.map((place) => placeEvidence(place)).join('\n'),
      },
    ]
  }
  return [...phrase(true), ...phrase(false)]
}
