import type { ComponentProps, ReactNode } from 'react'

export type WayAnchorProps = ComponentProps<'a'>

export type ExternalLinkProps = {
  href: string
  children: ReactNode
  className?: string
}
