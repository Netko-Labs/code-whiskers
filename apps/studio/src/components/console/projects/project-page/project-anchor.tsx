import { useLocation } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import type { ProjectAnchorProps } from './lib'

/** Exists only once the project has loaded, after the router looked for it, so it shows itself. */
export function ProjectAnchor({ id, children }: ProjectAnchorProps) {
  const section = useRef<HTMLDivElement>(null)
  const isNamed = useLocation({ select: ({ hash }) => hash === id })

  useEffect(() => {
    if (isNamed) section.current?.scrollIntoView()
  }, [isNamed])

  return (
    <div ref={section} id={id} className="scroll-mt-6">
      {children}
    </div>
  )
}
