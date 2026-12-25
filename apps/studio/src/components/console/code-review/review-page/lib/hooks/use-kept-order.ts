import { useState } from 'react'
import type { FileGroup } from '../../../shared/review-model'

/**
 * Files stand where the first look found them. Their order follows the worst finding left in each, so
 * a decision about one would move the others under the hand that made it.
 */
export function useKeptOrder(files: FileGroup[]): FileGroup[] {
  const [places] = useState(() => new Map(files.map(({ file }, place) => [file, place])))
  const placeOf = ({ file }: FileGroup) => places.get(file) ?? places.size
  return [...files].sort((a, b) => placeOf(a) - placeOf(b))
}
