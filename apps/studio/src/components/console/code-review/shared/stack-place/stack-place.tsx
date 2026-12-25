import { slugOf } from '@/shared/github-url'
import { LayerLink } from './layer-link'
import { type StackPlaceProps, stackWords } from './lib'

/** Which layer of a stack it is, and the way to the ones beside it. Nothing when it stands alone. */
export function StackPlace({ pull }: StackPlaceProps) {
  const words = stackWords(pull)
  if (!words) return null
  const { layerBelow, layerAbove } = pull
  const slug = slugOf(pull)

  return (
    <>
      <span>{words}</span>
      {layerBelow && <LayerLink layer={layerBelow} side="below" slug={slug} />}
      {layerAbove && <LayerLink layer={layerAbove} side="above" slug={slug} />}
    </>
  )
}
