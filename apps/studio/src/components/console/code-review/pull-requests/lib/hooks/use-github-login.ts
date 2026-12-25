import { useQuery } from '@tanstack/react-query'
import { githubLoginQuery } from '@/integrations/studio-api'
import { useViewer } from '../../../../shared/console-data'
import type { GithubLogin } from '../types'

/** Who the viewer is on GitHub: kept since they signed in, and only asked of GitHub without that. */
export function useGithubLogin(): GithubLogin {
  const kept = useViewer()?.githubLogin ?? null
  const asked = useQuery({ ...githubLoginQuery(), enabled: kept === null, retry: false })

  return {
    login: kept ?? asked.data?.login ?? null,
    isPending: kept === null && asked.isPending,
    isError: kept === null && asked.isError,
  }
}
