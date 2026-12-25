export type Touch = (key: string, write: (now: Date) => Promise<unknown>) => void
