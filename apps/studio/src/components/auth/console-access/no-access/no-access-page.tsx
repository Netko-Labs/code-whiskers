import { formatNames } from '@/shared/format-names'
import { AccessFrame } from '../access-frame'
import { AccessHeading } from '../access-heading'
import { ACCESS_TEXT, type NoAccessPageProps, useAccessCheck } from '../lib'
import { CheckAgain } from './check-again'
import { WaysIn } from './ways-in'

/** Signed in, but on nobody's list. Nothing of the console is asked for while this is up. */
export function NoAccessPage({ viewer }: NoAccessPageProps) {
  const check = useAccessCheck()
  const who = viewer.githubLogin ? `@${viewer.githubLogin}` : viewer.name

  if (check.state === 'checking') {
    return (
      <AccessFrame viewer={viewer}>
        <AccessHeading expression="thinking" title="Checking your GitHub access">
          <p role="status" className={ACCESS_TEXT}>
            Looking for an approved installation that includes {who}.
          </p>
        </AccessHeading>
      </AccessFrame>
    )
  }

  if (check.state === 'unanswered') {
    return (
      <AccessFrame viewer={viewer}>
        <AccessHeading expression="confused" title="Your access could not be checked">
          <p className={ACCESS_TEXT}>
            You are signed in as {who}, but GitHub could not be asked, so it is not known yet
            whether you may come in. Nothing was changed.
          </p>
        </AccessHeading>
        <CheckAgain check={check} />
        <WaysIn isRefused={false} />
      </AccessFrame>
    )
  }

  const areSeveral = check.waiting.length > 1
  return (
    <AccessFrame viewer={viewer}>
      <AccessHeading expression="confused" title="You don’t have access yet">
        <p className={ACCESS_TEXT}>
          You are signed in as {who}, but no GitHub installation approved on this CodeWhiskers
          includes you.
        </p>
        {check.waiting.length > 0 && (
          <p className="m-0 text-pretty text-foreground text-ui">
            {formatNames(check.waiting)} {areSeveral ? 'have' : 'has'} the App and{' '}
            {areSeveral ? 'wait' : 'waits'} for a member to approve {areSeveral ? 'them' : 'it'}.
          </p>
        )}
      </AccessHeading>
      <WaysIn isRefused />
      <CheckAgain check={check} />
    </AccessFrame>
  )
}
