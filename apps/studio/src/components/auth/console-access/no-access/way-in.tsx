import type { WayInProps } from '../lib'

export function WayIn({ title, description, children }: WayInProps) {
  return (
    <li className="flex items-center justify-between gap-6 py-4 max-sm:flex-col max-sm:items-start max-sm:gap-3">
      <span className="flex min-w-0 flex-col gap-0.5 text-ui">
        <span className="font-medium text-foreground">{title}</span>
        <span className="text-pretty text-muted-foreground">{description}</span>
      </span>
      <span className="shrink-0">{children}</span>
    </li>
  )
}
