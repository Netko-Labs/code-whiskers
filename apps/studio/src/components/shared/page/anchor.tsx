import { useLocation } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { PAGE_GROUND, showWhileGrowing } from '@/shared/dom-events'
import type { AnchorProps } from './lib'

/**
 * What an address can name after its `#`. It mostly comes with its data, after the router looked for
 * it, so it shows itself, and stays while what is above it is still loading.
 */
export function Anchor({ id, children }: AnchorProps) {
  const target = useRef<HTMLDivElement>(null)
  const isNamed = useLocation({ select: ({ hash }) => hash === id })

  useEffect(() => {
    const page = target.current?.closest<HTMLElement>(`[${PAGE_GROUND}]`)
    if (!isNamed || !page) return
    return showWhileGrowing(page, page.children, () => target.current?.scrollIntoView())
  }, [isNamed])

  return (
    <div ref={target} id={id} className="scroll-mt-8">
      {children}
    </div>
  )
}
