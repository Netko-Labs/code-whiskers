import { useState } from 'react'
import type { FileGroup } from '../../../shared/review-model'

/**
 * Files stand where they were first seen. Their order follows the worst finding left in each, so a
 * decision about one would move the others under the hand that made it.
 */
export function useKeptOrder(files: FileGroup[]): FileGroup[] {
  const [seen, setSeen] = useState<string[]>([])
  const newcomers = files.map(({ file }) => file).filter((file) => !seen.includes(file))
  const places = [...seen, ...newcomers]
  if (newcomers.length > 0) setSeen(places)
  return [...files].sort((a, b) => places.indexOf(a.file) - places.indexOf(b.file))
}
