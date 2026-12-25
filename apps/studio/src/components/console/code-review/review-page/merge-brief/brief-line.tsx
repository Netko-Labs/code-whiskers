import type { BriefLineProps } from '../lib'

/** One thing to know, under its name in a narrow page and beside it in a wide one. */
export function BriefLine({ label, children }: BriefLineProps) {
  return (
    <div className="grid gap-x-6 gap-y-1 border-rule-soft border-t py-3 first:border-t-0 @2xl:grid-cols-[128px_minmax(0,1fr)]">
      <dt className="text-muted-foreground text-ui">{label}</dt>
      <dd className="m-0 flex min-w-0 flex-col gap-2 text-ui">{children}</dd>
    </div>
  )
}
