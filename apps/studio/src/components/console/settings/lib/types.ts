import type { ReactNode } from 'react'
import type { Installation } from '@/integrations/studio-api'

export type SettingsLayoutProps = {
  children: ReactNode
}

/** What a link into GitHub's own pages needs to know about an account. */
export type GithubAccount = Pick<Installation, 'installationId' | 'login' | 'accountType'>
