import { ExternalLink } from '@/components/shared/text-link'
import { formatNames } from '@/shared/format-names'
import { PersonAvatar } from '../../shared/console-ui'
import { SettingsRow, StateText } from '../../shared/settings-ui'
import { type MemberRowProps, presenceOf } from './lib'

/** Read-only on purpose: who belongs is GitHub's decision. */
export function MemberRow({ member, isViewer }: MemberRowProps) {
  const { name, image, githubLogin, organizations } = member
  const presence = presenceOf(member)

  return (
    <SettingsRow>
      <PersonAvatar name={name} image={image} isSelf={isViewer} size="lg" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="line-clamp-2 break-words font-medium text-ui">{name}</span>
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
    </SettingsRow>
  )
}
