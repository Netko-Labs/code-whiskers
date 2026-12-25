import type { SaysWhyProps } from './lib'

/** Words that name the outage themselves: while they are on screen the frame does not repeat them. */
export function SaysWhy({ children }: SaysWhyProps) {
  return <span data-says-why="">{children}</span>
}
