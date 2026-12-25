import type { ReactNode } from 'react'

export type Drawn = {
  /** What it hands to one of its parts, which has to be there; by its label where there are several. */
  propsOf: <Props>(Part: (props: Props) => ReactNode, label?: string) => Props
}
