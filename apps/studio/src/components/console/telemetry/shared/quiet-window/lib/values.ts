import type { QuietCopy, QuietSignal } from './types'

export const QUIET_COPY: Record<QuietSignal, QuietCopy> = {
  logs: {
    noun: 'lines',
    newest: 'line',
    setupTitle: 'No logs yet',
    setupDescription:
      'Point an OpenTelemetry log exporter at this console and lines stream in here as they arrive.',
  },
  traces: {
    noun: 'traces',
    newest: 'span',
    setupTitle: 'No traces yet',
    setupDescription:
      'Point an OpenTelemetry trace exporter at this console and each request your services handle opens here as a waterfall.',
  },
  services: {
    noun: 'services',
    newest: 'line or span',
    setupTitle: 'No services yet',
    setupDescription:
      'A service shows up here with its first log line or span, under the name it calls itself.',
  },
}
