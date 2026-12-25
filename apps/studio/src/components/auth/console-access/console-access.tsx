import { Button } from '@code-whiskers/ui/components/button'
import { STANDALONE_TEXT, StandaloneFrame, StandaloneHeading } from '@/components/core/standalone'
import { RETRY_LABEL, RETRYING_LABEL } from '@/components/shared/empty-state'
import { ConsoleFrame } from './console-frame'
import { type ConsoleAccessProps, useConsoleAccess } from './lib'
import { NoAccessPage } from './no-access'

/** The console's door: nothing behind it renders, and so nothing asks for data, before it opens. */
export function ConsoleAccess({ seed, children }: ConsoleAccessProps) {
  const { access, viewer, isRetrying, retry } = useConsoleAccess(seed)

  if (access === 'member') return children
  if (access === 'newcomer' && viewer) return <NoAccessPage viewer={viewer} />
  if (access === 'unreachable') {
    return (
      <StandaloneFrame>
        <StandaloneHeading expression="confused" title="CodeWhiskers did not answer">
          <p className={STANDALONE_TEXT}>
            The console opens once it knows who you are. Nothing was changed.
          </p>
        </StandaloneHeading>
        <Button
          type="button"
          size="sm"
          className="self-start"
          disabled={isRetrying}
          onClick={retry}
        >
          {isRetrying ? RETRYING_LABEL : RETRY_LABEL}
        </Button>
      </StandaloneFrame>
    )
  }
  return <ConsoleFrame />
}
