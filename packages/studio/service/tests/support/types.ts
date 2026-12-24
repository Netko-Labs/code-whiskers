export type Answer = () => Response | Promise<Response>

export interface Received {
  path: string
  body: Record<string, unknown>
}

export interface Receiver {
  received: Received[]
  /** Answers for the next requests, in order; after them everything is `200 ok`. */
  answerWith(...answers: Answer[]): void
  stop(): Promise<void>
}

/** Both as PEM. */
export interface Certificate {
  key: string
  cert: string
}
