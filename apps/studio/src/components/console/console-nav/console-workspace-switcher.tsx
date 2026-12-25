import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { IconBrandGithub, IconRefresh } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useOrgChoices, WORKSPACE_BUTTON, WORKSPACE_ROW } from './lib'
import { WorkspaceMenu } from './workspace-menu'

/** No installation yet: the switcher becomes the one call to action that unlocks everything. */
export function ConsoleWorkspaceSwitcher() {
  const { status, installUrl, retry, ...menu } = useOrgChoices()

  if (status === 'loading') {
    return (
      <span aria-hidden className={WORKSPACE_ROW}>
        <Skeleton className="size-5 shrink-0 rounded-[5px]" />
        <Skeleton className="h-3 w-24" />
      </span>
    )
  }
  if (status === 'failed') {
    return (
      <button type="button" onClick={retry} className={WORKSPACE_BUTTON}>
        <IconRefresh className="size-4 shrink-0 text-muted-foreground" stroke={1.75} />
        <span className="truncate">Reload organizations</span>
      </button>
    )
  }
  if (status === 'none') {
    const words = (
      <>
        <IconBrandGithub className="size-4 shrink-0" stroke={1.75} />
        <span className="truncate">Connect GitHub</span>
      </>
    )
    return installUrl ? (
      <a href={installUrl} target="_blank" rel="noreferrer" className={WORKSPACE_BUTTON}>
        {words}
      </a>
    ) : (
      <Link to="/console/settings/github" className={WORKSPACE_BUTTON}>
        {words}
      </Link>
    )
  }
  return <WorkspaceMenu {...menu} installUrl={installUrl} />
}
