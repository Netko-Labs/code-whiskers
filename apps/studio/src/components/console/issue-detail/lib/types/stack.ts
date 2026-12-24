import type { WhiskersEventException, WhiskersEventFrame } from '@/integrations/whiskers'

/** `library` is somebody else's code; `shared` are the frames the error above went through too. */
export type FoldReason = 'library' | 'shared'

export type FrameGroup =
  | { kind: 'app'; index: number; frame: WhiskersEventFrame }
  | { kind: 'folded'; index: number; reason: FoldReason; frames: WhiskersEventFrame[] }

export type StackDepth = {
  /** Groups shown at first. */
  shown: number
  /** Frames under them. */
  deeper: number
}

export type SourceLine = {
  number: number | null
  text: string
  isHit: boolean
}

export type RootCause = {
  error: WhiskersEventException
  /** Its place in the chain, which is also where the stack shows it. */
  index: number
}

export type PathParts = {
  directory: string
  name: string
}

export type EventStackProps = {
  errors: WhiskersEventException[]
  /** What the event says, for a stack that came without an error. */
  message: string
}

export type EventErrorProps = {
  error: WhiskersEventException
  index: number
  /** Null for the one that was thrown. */
  above: WhiskersEventException | null
  message: string
}

export type EventFrameProps = {
  frame: WhiskersEventFrame
  isFirst: boolean
}

export type FramePlaceProps = {
  frame: WhiskersEventFrame
  className?: string
}

export type FoldedFramesProps = {
  frames: WhiskersEventFrame[]
  reason: FoldReason
  isOpenAtFirst: boolean
}

export type SourceLinesProps = {
  lines: SourceLine[]
}

export type FrameVariablesProps = {
  variables: Record<string, unknown>
}
