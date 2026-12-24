import { formatNames } from '@/shared/format-names'
import { PersonAvatar } from '../../shared/console-ui'
import { ExternalLink, StateText } from '../shared/settings-ui'
import { type MemberRowProps, presenceOf } from './lib'

/** Read-only on purpose: who belongs is GitHub's decision. */
export function MemberRow({ member, isViewer }: MemberRowProps) {
  const { name, image, githubLogin, organizations } = member
  const presence = presenceOf(member)

  return (
    <li className="flex items-center gap-3 border-rule-soft border-b py-3 last:border-b-0">
      <PersonAvatar name={name} image={image} isSelf={isViewer} className="size-8 text-2xs" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate font-medium text-ui">{name}</span>
          {isViewer && <span className="shrink-0 text-2xs text-muted-foreground">you</span>}
        </span>
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-2xs text-muted-foreground">
          {githubLogin && (
            <ExternalLink
              href={`https://github.com/${githubLogin}`}
              className="font-mono text-muted-foreground"
            >
              @{githubLogin}
            </ExternalLink>
          )}
          <span>through {formatNames(organizations)}</span>
        </span>
      </div>
      <StateText state={presence.state} className="shrink-0 text-2xs text-muted-foreground">
        {presence.text}
      </StateText>
    </li>
  )
}
