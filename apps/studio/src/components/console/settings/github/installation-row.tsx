import { PersonAvatar } from '../../shared/console-ui'
import { ExternalLink, StateText } from '../shared/settings-ui'
import type { InstallationRowProps } from './lib'

/** One GitHub account: who it is, how it stands here, and what can be done about it. */
export function InstallationRow({ installation, status, children }: InstallationRowProps) {
  const { login, name, avatarUrl } = installation

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-rule-soft border-b py-3 last:border-b-0">
      <PersonAvatar name={name ?? login} image={avatarUrl} className="size-8 rounded-md text-2xs" />
      <div className="flex min-w-0 flex-1 basis-56 flex-col">
        <ExternalLink
          href={`https://github.com/${login}`}
          className="self-start font-medium text-ui"
        >
          {login}
        </ExternalLink>
        <StateText
          state={status.state}
          tone={status.tone}
          className="text-2xs text-muted-foreground"
        >
          {status.text}
        </StateText>
      </div>
      {children && <div className="ml-auto flex shrink-0 items-center gap-1.5">{children}</div>}
    </li>
  )
}
