import type { z } from 'zod'
import type {
  MEMORY_KINDS,
  memoryActivitySchema,
  memoryNoteSchema,
  movedFindingsSchema,
} from '../schemas'

export type MemoryNote = z.infer<typeof memoryNoteSchema>
export type MemoryKind = (typeof MEMORY_KINDS)[number]
export type MemoryActivity = z.infer<typeof memoryActivitySchema>
export type MovedFindings = z.infer<typeof movedFindingsSchema>
export type MemoryNoteInput = {
  installationId: number
  repositoryId: number | null
  kind: MemoryKind
  body: string
  paths: string[]
}

export type MemoryNotePatch = Partial<Omit<MemoryNoteInput, 'installationId'>> & {
  status?: MemoryNote['status']
}
