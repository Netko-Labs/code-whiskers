export type MentionCommand = 'fix' | 'review' | 'ignore' | 'remember' | 'help' | 'question'

/** What the bot does at one word, where a question is in anybody's own. */
export type BotCommand = Exclude<MentionCommand, 'question'>

export type MemoryKind = 'rule' | 'preference' | 'dont_flag' | 'context' | 'lesson'

export type ParsedMention = {
  command: MentionCommand
  text: string
}

export type RememberRequest = {
  kind: MemoryKind
  body: string
}
