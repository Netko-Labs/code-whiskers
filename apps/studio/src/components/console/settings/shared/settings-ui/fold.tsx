import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@code-whiskers/ui/components/collapsible'
import { IconChevronDown } from '@tabler/icons-react'
import type { FoldProps } from './lib'

/** Rows most visits do not need; the summary says what is inside without opening it. */
export function Fold({ label, summary, isInitiallyOpen = false, children }: FoldProps) {
  return (
    <Collapsible defaultOpen={isInitiallyOpen}>
      <CollapsibleTrigger className="focus-ring group flex w-full items-center gap-2 rounded-sm py-3 text-left text-ui">
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
          <span className="font-medium">{label}</span>
          <span className="text-2xs text-muted-foreground">{summary}</span>
        </span>
        <IconChevronDown
          className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-base group-hover:text-foreground group-data-[panel-open]:rotate-180"
          stroke={2}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="border-rule-soft border-t">{children}</CollapsibleContent>
    </Collapsible>
  )
}
