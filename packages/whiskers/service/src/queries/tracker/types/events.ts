export interface EventFrame {
  file: string
  function: string
  line: number | null
  column: number | null
  isInApp: boolean
  context: string | null
  /** Source lines around `context`, when the SDK read them. */
  preContext: string[]
  postContext: string[]
  /** Local variables of our own frames; Python sends them by default. */
  variables: Record<string, unknown> | null
}

export interface EventException {
  type: string | null
  value: string | null
  /** How the SDK caught it: `onunhandledrejection`, `express`… */
  mechanism: string | null
  /** Where the error above holds this one: `cause`, or `errors[0]` when it holds several. */
  source: string | null
  /** False when nothing caught it but the SDK. */
  isHandled: boolean | null
  /** Throwing frame first. */
  frames: EventFrame[]
  /** As sent; more than `frames` when the stack was cut. */
  totalFrames: number
}

export interface EventRequest {
  method: string | null
  url: string | null
  query: string | null
  headers: Record<string, unknown> | null
  cookies: Record<string, unknown> | null
  data: unknown
}

export interface EventCrumb {
  /** ISO, whatever the SDK sent. */
  timestamp: string | null
  type: string | null
  category: string
  level: string
  message: string
}

interface EventLogLine {
  timestamp: Date
  level: string
  service: string
  message: string
}

export interface EventDetail {
  /** When it happened by the sender's clock, the one its breadcrumbs use. */
  occurredAt: string | null
  level: string
  message: string
  environment: string | null
  release: string | null
  traceId: string | null
  transaction: string | null
  /** What a message without a stack has to say where it came from. */
  logger: string | null
  /** The build of a release, as a phone's app has several. */
  dist: string | null
  serverName: string | null
  platform: string | null
  sdk: string | null
  /** The thrown error, then its causes. */
  exceptions: EventException[]
  /** The thrown error's own frames; what consoles from before `exceptions` read. */
  frames: EventFrame[]
  breadcrumbs: EventCrumb[]
  totalBreadcrumbs: number
  tags: Record<string, string>
  user: Record<string, unknown> | null
  request: EventRequest | null
  contexts: Record<string, Record<string, unknown>>
  extra: Record<string, unknown> | null
}

/** What the trace of an event left on this instance. */
export interface EventTrace {
  /** The lines closest to the event, oldest first. */
  logs: EventLogLine[]
  totalLogs: number
  /** Spans arrived too, so the trace page has something to show. */
  hasSpans: boolean
}

export interface IssueEventDetail extends EventDetail, EventTrace {
  receivedAt: Date
  /** Our row id — what `/v1/issues/:id/events/:eventId` takes. */
  id: string
  /** The SDK's own event id. */
  eventId: string | null
  /** The next older event of the issue. */
  prevId: string | null
  /** The next newer event of the issue. */
  nextId: string | null
}

interface IssueEventSummary {
  id: string
  eventId: string | null
  receivedAt: Date
  level: string
  message: string
  environment: string | null
  release: string | null
}

export interface IssueEventPage {
  events: IssueEventSummary[]
  nextCursor: string | null
  /** Events still stored; the issue's own count includes those that expired. */
  total: number
}

interface ProjectEnvironments {
  projectId: string
  environments: string[]
  /** Without `test`, where only the console's own test event names it. */
  appEnvironments: string[]
  /** Some of its events name none. */
  hasUnnamed: boolean
}

export interface EventEnvironments {
  /** Of all the projects together, each once. */
  environments: string[]
  /** Without a project that names more than are looked up: its list would be cut short. */
  projects: ProjectEnvironments[]
}
