import { ExternalLink } from '@/components/shared/text-link'
import { PersonAvatar } from '../../shared/console-ui'
import { SettingsRow, StateText } from '../../shared/settings-ui'
import type { InstallationRowProps } from './lib'

/** One GitHub account: who it is, how it stands here, and what can be done about it. */
export function InstallationRow({ installation, status, children }: InstallationRowProps) {
  const { login, name, avatarUrl } = installation

  return (
    <SettingsRow className="flex-wrap gap-y-2">
      <PersonAvatar name={name ?? login} image={avatarUrl} size="lg" className="rounded-md" />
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
      {children && (
        <div className="flex shrink-0 items-center gap-1.5 max-sm:pl-11 sm:ml-auto">{children}</div>
      )}
    </SettingsRow>
  )
}
