import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@code-whiskers/ui/components/dropdown-menu'
import { IconArrowUpRight, IconSelector } from '@tabler/icons-react'
import { installationSettingsUrl, WORKSPACE_BUTTON, type WorkspaceMenuProps } from './lib'
import { WorkspaceAvatar } from './workspace-avatar'

export function WorkspaceMenu({ choices, current, installUrl, pick }: WorkspaceMenuProps) {
  const settingsUrl = installationSettingsUrl(choices, current)
  const onGithub = [
    { label: 'Add an account', href: installUrl },
    { label: 'Configure on GitHub', href: settingsUrl },
  ].flatMap(({ label, href }) => (href ? { label, href } : []))

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={WORKSPACE_BUTTON}>
        <WorkspaceAvatar org={current} />
        <span className="min-w-0 flex-1 truncate font-semibold text-foreground">
          <span className="sr-only">Organization: </span>
          {current.name}
        </span>
        <IconSelector className="size-3.5 shrink-0 text-muted-foreground" stroke={1.75} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="w-62">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Organizations</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={current.login}>
            {choices.map((org) => (
              <DropdownMenuRadioItem
                key={org.login}
                value={org.login}
                label={org.name}
                onClick={() => pick(org)}
              >
                <WorkspaceAvatar org={org} />
                <span className="truncate">{org.name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        {onGithub.length > 0 && <DropdownMenuSeparator />}
        {onGithub.map(({ label, href }) => (
          <DropdownMenuItem
            key={label}
            render={<a href={href} target="_blank" rel="noreferrer" aria-label={label} />}
          >
            <span className="flex-1">{label}</span>
            <IconArrowUpRight className="size-3.5 text-muted-foreground" stroke={1.75} />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
