import type { WhiskersReleaseEnvironment } from '@/integrations/whiskers'

export type PlacesPhrase = {
  text: string
  isLive: boolean
  /** The evidence behind it, one line per environment. */
  detail: string
}

export type ReleasePlacesProps = {
  environments: WhiskersReleaseEnvironment[]
  className?: string
}
