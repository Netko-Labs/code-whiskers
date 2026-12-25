import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { STANDALONE_TEXT, StandaloneFrame, StandaloneHeading } from '../standalone'
import { NOT_FOUND_DESCRIPTION, NOT_FOUND_HOME_LABEL, NOT_FOUND_TITLE } from './lib'

export function NotFound() {
  return (
    <StandaloneFrame>
      <StandaloneHeading expression="sleeping" title={NOT_FOUND_TITLE}>
        <p className={STANDALONE_TEXT}>{NOT_FOUND_DESCRIPTION}</p>
      </StandaloneHeading>
      <Link to="/" className={buttonVariants({ size: 'sm', className: 'self-start' })}>
        {NOT_FOUND_HOME_LABEL}
      </Link>
    </StandaloneFrame>
  )
}
