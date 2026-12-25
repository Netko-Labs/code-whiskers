import { IconBox } from '@tabler/icons-react'
import type { WhiskersProject } from '@/integrations/whiskers'
import { GO_TARGETS } from '../../../lib'
import { NAV_GROUPS, NAV_PRIMARY, SETTINGS_NAV } from '../../../shared/console-data'
import type { PaletteCommand, PaletteSection } from '../types'
import { PAGE_KEYWORDS, PALETTE_GROUPS, TAB_PAGES } from '../values'

/** Pages that also have a `g` jump show it, so the menu teaches the shortcut. */
export function goShortcut(label: string): string[] | undefined {
  const target = GO_TARGETS.find((candidate) => candidate.label === label)
  return target ? ['g', target.key] : undefined
}

/** Every page that has an address of its own, under the name the navigation gives it. */
export function pageCommands(): PaletteCommand[] {
  const items = [...NAV_PRIMARY, ...NAV_GROUPS.flatMap((group) => group.items), ...TAB_PAGES]
  const pages = items.map(
    ({ label, icon, to, params }): PaletteCommand => ({
      id: `go:${to}:${params && 'bucket' in params ? params.bucket : ''}`,
      group: 'Go to',
      label,
      icon,
      keywords: PAGE_KEYWORDS[to],
      shortcut: goShortcut(label),
      target: { to, params },
    }),
  )
  const listed = new Set<string>(items.map((item) => item.to))
  const settings = SETTINGS_NAV.flatMap((group) => group.entries)
    .filter((entry) => !listed.has(entry.to))
    .map(
      ({ label, icon, to, isElsewhere, keywords = [] }): PaletteCommand => ({
        id: `go:${to}:`,
        group: 'Go to',
        label: isElsewhere ? label : `${label} settings`,
        icon,
        keywords: ['settings', 'preferences', ...keywords, ...(PAGE_KEYWORDS[to] ?? [])],
        target: { to },
      }),
    )
  return [...pages, ...settings]
}

export const projectCommands = (projects: WhiskersProject[]): PaletteCommand[] =>
  projects.map((project) => ({
    id: `project:${project.id}`,
    group: 'Projects',
    label: project.name,
    icon: IconBox,
    hint: project.repository ?? undefined,
    keywords: ['project', 'dsn', 'client key'],
    target: { to: '/console/projects/$projectId', params: { projectId: project.id } },
  }))

export function groupCommands(commands: PaletteCommand[]): PaletteSection[] {
  return PALETTE_GROUPS.map((group) => ({
    group,
    commands: commands.filter((command) => command.group === group),
  })).filter((entry) => entry.commands.length > 0)
}
