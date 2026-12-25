import type { CatExpressionName } from '@code-whiskers/ui/brand'
import type { ReactNode } from 'react'
import type { Viewer } from '@/integrations/studio-api'

export type StandaloneFrameProps = {
  /** Who is signed in, where the page is about them. */
  viewer?: Viewer
  children: ReactNode
}

export type StandaloneHeadingProps = {
  expression: CatExpressionName
  title: string
  children?: ReactNode
}
