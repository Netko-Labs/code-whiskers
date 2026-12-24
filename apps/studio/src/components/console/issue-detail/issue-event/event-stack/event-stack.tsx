import { Button } from '@code-whiskers/ui/components/button'
import { IconCopy } from '@tabler/icons-react'
import { Section } from '@/components/shared/page'
import { useConsoleStore } from '../../../use-console-store'
import { type EventStackProps, stackNoteOf, stackText } from '../../lib'
import { EventError } from './event-error'

function copyStack(text: string) {
  const { flash } = useConsoleStore.getState()
  navigator.clipboard
    .writeText(text)
    .then(() => flash('Stack trace copied'))
    .catch(() => flash('The browser refused the clipboard'))
}

/** What was thrown and everything that led to it, in one dark pane, the way a runtime prints it. */
export function EventStack({ errors, message }: EventStackProps) {
  const isBare = errors.every(({ frames }) => frames.length === 0)
  const note = stackNoteOf(errors, message)

  return (
    <Section
      title={errors.length > 0 ? 'Stack trace' : 'Message'}
      actions={
        !isBare && (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => copyStack(stackText(errors, message))}
            className="-mr-2 text-muted-foreground"
          >
            <IconCopy stroke={1.75} />
            Copy
          </Button>
        )
      }
    >
      <div className="dark overflow-hidden rounded-xl border border-border bg-canvas font-mono text-body text-xs leading-5">
        {errors.length === 0 ? (
          <p className="m-0 whitespace-pre-wrap break-words px-4 py-3 text-foreground">{message}</p>
        ) : (
          errors.map((error, index) => (
            <EventError
              key={index}
              index={index}
              error={error}
              above={errors[index - 1] ?? null}
              message={message}
            />
          ))
        )}
        {note && (
          <p className="m-0 border-rule-soft border-t px-4 py-3 font-sans text-muted-foreground text-pretty">
            {note}
          </p>
        )}
      </div>
    </Section>
  )
}
