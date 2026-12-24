/** What was typed into the search field of a list. */
export type ListSearch = {
  q?: string
}

/** The words as they are typed, and how to change them. */
export type ListWords = readonly [words: string, setWords: (words: string) => void]
