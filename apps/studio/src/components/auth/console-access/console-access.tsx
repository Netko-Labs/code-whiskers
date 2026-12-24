import { Button } from '@code-whiskers/ui/components/button'
import { AccessFrame } from './access-frame'
import { AccessHeading } from './access-heading'
import { ConsoleFrame } from './console-frame'
import { ACCESS_TEXT, type ConsoleAccessProps, useConsoleAccess } from './lib'
import { NoAccessPage } from './no-access'

/** The console's door: nothing behind it renders, and so nothing asks for data, before it opens. */
export function ConsoleAccess({ seed, children }: ConsoleAccessProps) {
  const { access, viewer, retry } = useConsoleAccess(seed)

  if (access === 'member') return children
  if (access === 'newcomer' && viewer) return <NoAccessPage viewer={viewer} />
  if (access === 'unreachable') {
    return (
      <AccessFrame>
        <AccessHeading expression="confused" title="CodeWhiskers did not answer">
          <p className={ACCESS_TEXT}>
            The console opens once it knows who you are. Nothing was changed.
          </p>
        </AccessHeading>
        <Button type="button" size="sm" className="self-start" onClick={retry}>
          Try again
        </Button>
      </AccessFrame>
    )
  }
  return <ConsoleFrame />
}
