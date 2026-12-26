import { IconPlus } from '@tabler/icons-react'
import type { NewLabelProps } from './lib'

/**
 * What a list page makes, on its one filled button; the page or dialog it opens is called the same.
 * The smallest phones have no room for "Destinations" and "New destination" on one line.
 */
export function NewLabel({ thing }: NewLabelProps) {
  return (
    <>
      <IconPlus stroke={1.75} />
      <span>
        New<span className="max-[375px]:sr-only"> {thing}</span>
      </span>
    </>
  )
}
