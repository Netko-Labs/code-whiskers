import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { MOVED_SECTIONS, parseSectionTab } from '@/components/console/shared/console-routing'

/** Every section has a route of its own; this one is for the addresses of older ones. */
export const Route = createFileRoute('/console/$section')({
  validateSearch: parseSectionTab,
  beforeLoad: ({ params }) => {
    const moved = MOVED_SECTIONS[params.section]
    if (moved) throw redirect({ to: moved, replace: true })
    throw notFound()
  },
})
