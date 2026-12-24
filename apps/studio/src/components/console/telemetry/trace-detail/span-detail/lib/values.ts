/** Internal and unspecified say nothing a reader could use. */
export const KIND_WORDS: Record<number, string> = {
  2: 'server',
  3: 'client',
  4: 'producer',
  5: 'consumer',
}

export const EXCEPTION_EVENT = 'exception'
/** Where the worker keeps the sentence an exporter attaches to a failed span. */
export const STATUS_DESCRIPTION = 'otel.status_description'
/** Told once already, among the facts of the span. */
export const TOLD_ATTRIBUTES = ['service.version', 'deployment.environment.name']
