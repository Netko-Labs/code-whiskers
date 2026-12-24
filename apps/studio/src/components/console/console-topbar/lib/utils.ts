import { NAV_GROUPS, NAV_PRIMARY, settingsLabelFor } from '../../shared/console-data'
import { shortRelease } from '../../shared/issue-lifecycle'
import type { Crumb, ProjectNameLookup } from './types'
import { ALERT_CRUMBS, ALERTS_PATH, PROJECTS_PATH, SETTINGS_PATH, SHORT_ID } from './values'

/** A section is reached through the generic route, or through a page of its own. */
function sectionCrumbs(section: string): Crumb[] {
  for (const group of NAV_GROUPS) {
    const item = group.items.find(({ to, params }) =>
      params && 'section' in params ? params.section === section : to === `/console/${section}`,
    )
    if (item) return [{ label: group.label }, { label: item.label, isHeading: true }]
  }
  return []
}

/** A malformed escape stays as typed rather than breaking the bar. */
function decodedSegment(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/** The top bar's trail, read off the URL alone so it is right on the first paint. */
export function crumbsFor(pathname: string, projectName: ProjectNameLookup): Crumb[] {
  const [, area, id, page] = pathname.split('/').filter(Boolean)
  if (!area) return []

  if (area === 'overview') return [{ label: 'Overview' }]
  if (area === 'triage') {
    const item = NAV_PRIMARY.find(
      (candidate) =>
        candidate.params && 'bucket' in candidate.params && candidate.params.bucket === id,
    )
    return [{ label: 'Triage' }, { label: item?.label ?? 'Inbox', isHeading: true }]
  }
  if (area === 'issues' && id) {
    return [
      { label: 'Errors' },
      { label: 'Issues', section: 'issues' },
      { label: id.slice(0, SHORT_ID), isMono: true },
    ]
  }
  if (area === 'reviews' && id) {
    return [
      { label: 'Code review' },
      { label: 'Pull requests', section: 'pull-requests' },
      { label: id.slice(0, SHORT_ID), isMono: true },
    ]
  }
  if (area === 'releases' && id) {
    return [
      { label: 'Errors' },
      { label: 'Releases', section: 'releases' },
      { label: shortRelease(decodedSegment(id)), isMono: true },
    ]
  }
  if (area === 'alerts') {
    if (!id) return [{ label: 'Errors' }, { label: 'Alerts', isHeading: true }]
    return [
      { label: 'Errors' },
      { label: 'Alerts', to: ALERTS_PATH },
      ALERT_CRUMBS[id] ?? { label: 'Rule' },
    ]
  }
  if (area === 'traces' && id) {
    return [
      { label: 'Telemetry' },
      { label: 'Traces', section: 'traces' },
      { label: id.slice(0, SHORT_ID), isMono: true },
    ]
  }
  if (area === 'projects') {
    if (!id) return [{ label: 'Projects', isHeading: true }]
    const projects = { label: 'Projects', to: PROJECTS_PATH }
    if (id === 'new') return [projects, { label: 'New project' }]
    const project = { label: projectName(id) ?? `Project ${id.slice(0, SHORT_ID)}` }
    if (page !== 'setup') return [projects, project]
    return [projects, { ...project, to: `${PROJECTS_PATH}/${id}` }, { label: 'Setup' }]
  }
  if (area === 'settings') {
    return [
      { label: 'Settings', to: SETTINGS_PATH },
      { label: settingsLabelFor(pathname) ?? 'General', isHeading: true },
    ]
  }
  return sectionCrumbs(area)
}

/** Where "back" goes from a page: the nearest earlier crumb that links somewhere. */
export function parentOf(crumbs: Crumb[]): Crumb | undefined {
  const links = crumbs.slice(0, -1).filter((crumb) => crumb.section !== undefined || crumb.to)
  return links.at(-1)
}

/**
 * What a tab, a bookmark and the browser's history call a page: its name, then its place. `name` is
 * what a page has learned about itself; without it the address has to do.
 */
export function titleFor(pathname: string, name?: string | null): string {
  const crumbs = crumbsFor(pathname, () => undefined)
  const own = name || (crumbs.at(-1)?.label ?? 'Console')
  const names = [own, parentOf(crumbs)?.label, 'CodeWhiskers']
  return names.filter(Boolean).join(' · ')
}
