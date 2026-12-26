import { FACT_DOT, FACT_WORDS } from './values'

export const factsOf = (line: string): string[] => line.split(' · ')

export const isSentence = (fact: string): boolean => fact.split(' ').length > FACT_WORDS

/** For facts that were joined somewhere else. */
export const endLinesOnDots = (text: string): string => text.replaceAll(' · ', FACT_DOT)
