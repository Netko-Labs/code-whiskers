import type { ConnectionNote, Outage, OutageWords } from './types'

const LOADS_ITSELF = 'This page loads by itself once it does.'

export const OUTAGE_WORDS: Record<Outage, OutageWords> = {
  away: { who: 'The server did not answer', next: LOADS_ITSELF },
  unreachable: { who: 'Whiskers is not answering', next: LOADS_ITSELF },
  refused: {
    who: 'Whiskers refuses studio',
    next: 'INTERNAL_TOKEN has to be the same in both apps.',
  },
  degraded: {
    who: 'Whiskers runs without its database',
    next: 'This page loads by itself once it is back.',
  },
}

export const ASK_FOR_LESS = 'Narrow the scope or the filters.'

export const RECONNECTING: ConnectionNote = {
  text: 'Reconnecting',
  state: 'running',
  tone: 'neutral',
}
