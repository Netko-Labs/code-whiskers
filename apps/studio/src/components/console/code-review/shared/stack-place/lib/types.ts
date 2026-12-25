import type { StackLayer, WhiskersPull } from '@/integrations/whiskers'

export type StackPlaceProps = {
  pull: WhiskersPull
}

export type LayerLinkProps = {
  layer: StackLayer
  side: 'below' | 'above'
  slug: string
}
