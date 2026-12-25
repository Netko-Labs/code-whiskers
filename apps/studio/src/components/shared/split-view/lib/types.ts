import type { ReactNode, RefObject, SyntheticEvent } from 'react'

export type SplitViewProps = {
  list: ReactNode
  /** `null` gives the list the full width; the detail pane slides in when it arrives. */
  detail: ReactNode | null
  /** On a phone the detail covers the list; this clears the selection and brings the list back. */
  onBack?: () => void
  /** The list's name ("Inbox"), said on the way back; without it the button reads "Back". */
  backLabel?: string
  /** Stands at the end of the way back, such as the way to the next item. */
  backActions?: ReactNode
  /** Pixels, or a share with its sign: the server writes it into the page, where a bare one is void. */
  listDefaultSize?: number | `${number}%`
  listMinSize?: number | string
  detailMinSize?: number | string
  className?: string
}

export type SplitCoverProps = Pick<
  SplitViewProps,
  'list' | 'detail' | 'onBack' | 'backLabel' | 'backActions' | 'className'
>

export type CoverFocus = {
  listRef: RefObject<HTMLDivElement | null>
  backRef: RefObject<HTMLButtonElement | null>
  rememberRow: (event: SyntheticEvent<HTMLElement>) => void
}
