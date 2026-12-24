import type { Viewer } from '@/integrations/studio-api'

/** `unknown` while nobody has asked yet, and when asking failed. */
export type ViewerSeed =
  | { status: 'signed-in'; viewer: Viewer }
  | { status: 'signed-out' }
  | { status: 'unknown' }
