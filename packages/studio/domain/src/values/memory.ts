export const MEMORY_KINDS = ['rule', 'preference', 'dont_flag', 'context', 'lesson'] as const
export const MEMORY_SOURCES = ['human', 'review', 'fix', 'agent'] as const
export const MEMORY_STATUSES = ['active', 'retired'] as const
export const MEMORY_ACTIONS = [
  'created',
  'edited',
  'retired',
  'restored',
  'deleted',
  'undone',
] as const
