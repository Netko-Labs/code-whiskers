import type { EditorStepProps } from './lib'

/** One clause of the rule: its word on the left, its choices beside it, a hairline between clauses. */
export function EditorStep({ label, children }: EditorStepProps) {
  return (
    <section
      aria-label={label}
      className="grid gap-x-6 gap-y-3 border-rule-soft border-b py-6 md:grid-cols-[88px_minmax(0,1fr)]"
    >
      <h2 className="m-0 font-semibold text-foreground text-ui leading-8">{label}</h2>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  )
}
