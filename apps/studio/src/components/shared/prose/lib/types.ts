export type ProseSpan =
  | { kind: 'text' | 'code'; text: string }
  | { kind: 'strong' | 'emphasis' | 'struck'; spans: ProseSpan[] }
  | { kind: 'link'; href: string; spans: ProseSpan[] }

export type ProseItem = {
  /** `null` for a plain item; a task list says which of its items are done. */
  isDone: boolean | null
  blocks: ProseBlock[]
}

export type ProseBlock =
  | { kind: 'paragraph' | 'heading' | 'code'; text: string }
  | { kind: 'list'; items: ProseItem[]; isOrdered: boolean; start: number }
  | { kind: 'quote'; blocks: ProseBlock[] }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'rule' }

/** What a line starts, if it shows anything, and the line after it. */
type BlockRead = { block: ProseBlock | null; next: number }
export type BlockReader = (lines: string[], at: number, depth: number) => BlockRead | null

export type ListMark = {
  /** Columns before the marker. */
  indent: number
  /** Columns before the words after it. */
  offset: number
  isOrdered: boolean
  number: number
  text: string
}

export type SpanFrame = { mark: string; spans: ProseSpan[] }

export type SpanProps = {
  span: ProseSpan
}

export type SpansProps = {
  spans: ProseSpan[]
}

export type BlockProps = {
  block: ProseBlock
}

export type BlocksProps = {
  blocks: ProseBlock[]
}

export type CodeTextProps = {
  children: string
  /** `auto` where the line may be in any language. */
  dir?: 'auto'
  className?: string
}

export type ProseProps = {
  /** Markdown a model or a person wrote. */
  children: string
  className?: string
}
