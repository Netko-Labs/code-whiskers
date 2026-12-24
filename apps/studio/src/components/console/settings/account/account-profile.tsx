import { useViewer } from '../../shared/console-data'
import { PersonAvatar } from '../../shared/console-ui'
import { ExternalLink } from '../shared/settings-ui'

/** Read-only on purpose: GitHub owns the name and the picture. */
export function AccountProfile() {
  const viewer = useViewer()
  if (!viewer) return null

  return (
    <div className="flex items-start gap-4">
      <PersonAvatar name={viewer.name} image={viewer.image} isSelf className="size-14 text-title" />
      <div className="flex min-w-0 flex-1 flex-col">
        <h2 className="m-0 truncate font-semibold text-title">{viewer.name}</h2>
        <span className="truncate text-muted-foreground text-ui">
          {viewer.githubLogin && <span className="font-mono text-xs">@{viewer.githubLogin}</span>}
          {viewer.githubLogin && ' · '}
          {viewer.email}
        </span>
        <p className="m-0 mt-1.5 text-pretty text-2xs text-muted-foreground">
          Name and picture come from{' '}
          <ExternalLink href="https://github.com/settings/profile">GitHub</ExternalLink> and are
          read again each time you open the console.
        </p>
      </div>
    </div>
  )
}
