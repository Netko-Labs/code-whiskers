import type { Viewer } from '@/integrations/studio-api'

/** `unknown` while nobody has asked yet, and when asking failed. */
export type ViewerSeed =
  | { status: 'signed-in'; viewer: Viewer }
  /** `signInAt` is studio's main address, when the page was asked for at another one. */
  | { status: 'signed-out'; signInAt: string | null }
  | { status: 'unknown' }
