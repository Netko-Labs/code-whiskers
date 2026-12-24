export type MentionCommand = 'fix' | 'review' | 'ignore' | 'remember' | 'question'

export type MemoryKind = 'rule' | 'preference' | 'dont_flag' | 'context' | 'lesson'

export type ParsedMention = {
  command: MentionCommand
  text: string
}

export type RememberRequest = {
  kind: MemoryKind
  body: string
}
