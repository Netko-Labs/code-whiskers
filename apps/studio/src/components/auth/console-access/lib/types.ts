import type { CatExpressionName } from '@code-whiskers/ui/brand'
import type { ReactNode } from 'react'
import type { ViewerSeed } from '@/integrations/auth'
import type { Viewer } from '@/integrations/studio-api'

/** `opening` is the only one that says nothing yet; every other one is an answer. */
export type ConsoleAccessState = 'opening' | 'member' | 'newcomer' | 'signed-out' | 'unreachable'

export type AccessEvidence = {
  viewer: Viewer | undefined
  error: unknown
}

export type ConsoleAccessResult = {
  access: ConsoleAccessState
  viewer: Viewer | undefined
  retry: () => void
}

export type ConsoleAccessProps = {
  /** What the server already knew when it sent the page. */
  seed: ViewerSeed | undefined
  children: ReactNode
}

/** What came of asking GitHub about a person no approved installation includes. */
export type AccessCheckState = 'checking' | 'refused' | 'unanswered'

export type AccessCheck = {
  state: AccessCheckState
  /** Asking again, with the last answer still on screen. */
  isChecking: boolean
  checkedAt: Date | null
  /** Their own installations that wait for a member. */
  waiting: string[]
  reason: string | null
  checkAgain: () => void
}

export type NoAccessPageProps = {
  viewer: Viewer
}

/** The console with its door shut: same canvas and panel, none of the navigation. */
export type AccessFrameProps = {
  viewer?: Viewer
  children: ReactNode
}

export type AccessHeadingProps = {
  expression: CatExpressionName
  title: string
  children?: ReactNode
}

export type WayInProps = {
  title: string
  description: ReactNode
  /** The one thing to press for it. */
  children: ReactNode
}

export type CheckAgainProps = {
  check: AccessCheck
}

export type WaysInProps = {
  /** GitHub answered that no approved installation includes them. */
  isRefused: boolean
}
