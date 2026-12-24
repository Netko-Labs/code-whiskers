import { Button } from '@code-whiskers/ui/components/button'
import { Input } from '@code-whiskers/ui/components/input'
import { Link } from '@tanstack/react-router'
import { Section } from '@/components/shared/page'
import { type ApiKeyCreateProps, SCOPE_LABEL, type ScopeChoice } from './lib'
import { ScopeCard } from './scope-card'

const SCOPES: ScopeChoice[] = [
  {
    value: 'read',
    label: SCOPE_LABEL.read,
    description: 'Sees what you see, over /v1 and MCP. For scripts, dashboards and CI.',
  },
  {
    value: 'loop',
    label: SCOPE_LABEL.loop,
    description: (
      <>
        Also answers findings, asks for another review, adds to memory, and merges in{' '}
        <Link
          to="/console/repositories"
          className="focus-ring rounded-sm text-foreground underline underline-offset-3"
        >
          repositories that let agents merge
        </Link>
        . For a coding agent.
      </>
    ),
  },
]

export function ApiKeyCreate({ form }: ApiKeyCreateProps) {
  return (
    <Section title="New key" className="animate-enter-up">
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          form.submit()
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') form.close()
        }}
      >
        <div
          role="radiogroup"
          aria-label="What the key may do"
          className="grid gap-3 sm:grid-cols-2"
        >
          {SCOPES.map((choice) => (
            <ScopeCard
              key={choice.value}
              choice={choice}
              isSelected={form.scope === choice.value}
              onSelect={() => form.setScope(choice.value)}
            />
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="api-key-name" className="font-medium text-ui">
            Name
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              id="api-key-name"
              autoFocus
              value={form.name}
              placeholder="release-dashboard CI"
              autoComplete="off"
              aria-invalid={form.error ? true : undefined}
              aria-describedby={form.error ? 'api-key-name-error' : undefined}
              onChange={(event) => form.setName(event.target.value)}
              className="h-8 min-w-48 flex-1 max-sm:basis-full"
            />
            <div className="ml-auto flex gap-2">
              <Button type="button" size="sm" variant="ghost" className="h-8" onClick={form.close}>
                Cancel
              </Button>
              <Button type="submit" size="sm" className="h-8" disabled={form.isPending}>
                {form.isPending ? 'Creating…' : 'Create key'}
              </Button>
            </div>
          </div>
          {form.error && (
            <p
              id="api-key-name-error"
              role="alert"
              className="m-0 animate-enter text-2xs text-severity-error-ink"
            >
              {form.error}
            </p>
          )}
        </div>
      </form>
    </Section>
  )
}
