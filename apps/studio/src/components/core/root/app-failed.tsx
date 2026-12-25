import { Button } from '@code-whiskers/ui/components/button'
import { STANDALONE_TEXT, StandaloneFrame, StandaloneHeading } from '../standalone'
import { APP_FAILED_DESCRIPTION, APP_FAILED_TITLE } from './lib'

/** For what threw around the pages, where nothing is left to go on with: only a load starts it over. */
export function AppFailed() {
  return (
    <StandaloneFrame>
      <StandaloneHeading expression="confused" title={APP_FAILED_TITLE}>
        <p className={STANDALONE_TEXT}>{APP_FAILED_DESCRIPTION}</p>
      </StandaloneHeading>
      <Button size="sm" className="self-start" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </StandaloneFrame>
  )
}
