import type { WhiskersProject } from '@/integrations/whiskers'
import { lastSignalAt } from '../../../ring-state'
import { DEFAULT_PLATFORM, PLATFORM_IDS } from '../constants'
import type { GuideContext, GuideStep, Platform, PlatformId } from '../types'
import { PLATFORMS } from '../values'
import {
  browserGuide,
  bunGuide,
  nextGuide,
  nodeGuide,
  reactGuide,
  tanstackStartGuide,
} from './guide-javascript'
import { dotnetGuide, goGuide, javaGuide, phpGuide, pythonGuide, rubyGuide } from './guide-server'
import { otherSdkGuide, otlpGuide } from './guide-telemetry'

const GUIDES: Record<PlatformId, (context: GuideContext) => GuideStep[]> = {
  node: nodeGuide,
  bun: bunGuide,
  browser: browserGuide,
  react: reactGuide,
  nextjs: nextGuide,
  'tanstack-start': tanstackStartGuide,
  python: pythonGuide,
  go: goGuide,
  ruby: rubyGuide,
  php: phpGuide,
  java: javaGuide,
  dotnet: dotnetGuide,
  sentry: otherSdkGuide,
  otlp: otlpGuide,
}

export const guideFor = (platform: PlatformId, context: GuideContext): GuideStep[] =>
  GUIDES[platform](context)

export function isPlatformId(value: unknown): value is PlatformId {
  return PLATFORM_IDS.some((id) => id === value)
}

export function platformOf(id: PlatformId): Platform {
  const platform = PLATFORMS.find((candidate) => candidate.id === id)
  if (!platform) throw new Error(`No platform ${id}`)
  return platform
}

/** Logs and traces and never an error: OpenTelemetry is what it runs, and all it needs. */
export const isTelemetryOnly = (
  project: Pick<WhiskersProject, 'lastEventAt' | 'lastLogAt' | 'lastSpanAt'>,
): boolean => !project.lastEventAt && lastSignalAt(project) !== null

/** The steps a project opens with: the ones it follows already, or else the most common. */
export const firstPlatformOf = (project: Parameters<typeof isTelemetryOnly>[0]): PlatformId =>
  isTelemetryOnly(project) ? 'otlp' : DEFAULT_PLATFORM

/** A name a shell can take without quotes: `Checkout API` runs as `checkout-api`. */
export function serviceNameOf(projectName: string): string {
  const slug = projectName
    .toLowerCase()
    .replace(/[^a-z0-9._]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'app'
}
