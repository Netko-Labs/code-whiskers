import type { AnyRouteMatch } from '@tanstack/react-router'
import { NAV_GROUPS, NAV_PRIMARY, settingsLabelFor } from '../../shared/console-data'
import { shortRelease } from '../../shared/issue-lifecycle'
import type { Crumb, RecordNameLookup } from './types'
import { ALERT_CRUMBS, ALERTS_PATH, PROJECTS_PATH, SETTINGS_PATH, SHORT_ID } from './values'

/** A page the sidebar lists sits under its group there. */
function listedCrumbs(area: string): Crumb[] {
  for (const group of NAV_GROUPS) {
    const item = group.items.find(({ to }) => to === `/console/${area}`)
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

/** Of the page the router found: `/console/settings/nope` matches as far as Settings goes. */
export function foundPath(matches: Pick<AnyRouteMatch, 'pathname' | '_notFound'>[]): string {
  if (matches.some(({ _notFound }) => _notFound)) return ''
  return matches.at(-1)?.pathname ?? ''
}

/** The top bar's trail, read off the URL alone so it is right on the first paint. */
export function crumbsFor(pathname: string, nameOf: RecordNameLookup): Crumb[] {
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
      { label: 'Issues', to: '/console/issues' },
      { label: id.slice(0, SHORT_ID), isMono: true },
    ]
  }
  if (area === 'reviews' && id) {
    const number = nameOf(id)
    return [
      { label: 'Code review' },
      { label: 'Pull requests', to: '/console/pull-requests' },
      number ? { label: number, isMono: true } : { label: 'Pull request' },
    ]
  }
  if (area === 'releases' && id) {
    return [
      { label: 'Errors' },
      { label: 'Releases', to: '/console/releases' },
      { label: shortRelease(decodedSegment(id)), isMono: true },
    ]
  }
  if (area === 'alerts') {
    if (!id) return [{ label: 'Errors' }, { label: 'Alerts', isHeading: true }]
    return [
      { label: 'Errors' },
      { label: 'Alerts', to: ALERTS_PATH },
      ALERT_CRUMBS.get(id) ?? { label: nameOf(id) ?? 'Rule' },
    ]
  }
  if (area === 'traces' && id) {
    return [
      { label: 'Telemetry' },
      { label: 'Traces', to: '/console/traces' },
      { label: id.slice(0, SHORT_ID), isMono: true },
    ]
  }
  if (area === 'projects') {
    if (!id) return [{ label: 'Projects', isHeading: true }]
    const projects = { label: 'Projects', to: PROJECTS_PATH }
    if (id === 'new') return [projects, { label: 'New project' }]
    const project = { label: nameOf(id) ?? `Project ${id.slice(0, SHORT_ID)}` }
    if (page !== 'setup') return [projects, project]
    return [projects, { ...project, to: `${PROJECTS_PATH}/${id}` }, { label: 'Setup' }]
  }
  if (area === 'settings') {
    return [
      { label: 'Settings', to: SETTINGS_PATH },
      { label: settingsLabelFor(pathname) ?? 'General', isHeading: true },
    ]
  }
  return listedCrumbs(area)
}

/** Whether the top bar carries the `h1` of the page at this address, or the page has its own. */
export function isTitledByTopbar(pathname = ''): boolean {
  return crumbsFor(pathname, () => undefined).at(-1)?.isHeading === true
}

/** Where "back" goes from a page: the nearest earlier crumb that links somewhere. */
export function parentOf(crumbs: Crumb[]): Crumb | undefined {
  return crumbs
    .slice(0, -1)
    .filter((crumb) => crumb.to)
    .at(-1)
}

/**
 * What a tab, a bookmark and the browser's history call a page: its name, then its place. `name` is
 * what a page has learned about itself, or about the project it belongs to; without it the address
 * has to do.
 */
export function titleFor(pathname: string, name?: string | null): string {
  const crumbs = crumbsFor(pathname, () => name ?? undefined)
  const isOfProject = pathname.startsWith(`${PROJECTS_PATH}/`)
  const own = (!isOfProject && name) || (crumbs.at(-1)?.label ?? 'Console')
  const names = [own, parentOf(crumbs)?.label, 'CodeWhiskers']
  return names.filter(Boolean).join(' · ')
}
