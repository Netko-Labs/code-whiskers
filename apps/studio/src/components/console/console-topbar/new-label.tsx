import { IconPlus } from '@tabler/icons-react'
import type { NewLabelProps } from './lib'

/** What a list page makes, on its one filled button; the page or dialog it opens is called the same. */
export function NewLabel({ thing }: NewLabelProps) {
  return (
    <>
      <IconPlus stroke={1.75} />
      New {thing}
    </>
  )
}
