import { FACT_DOT } from './values'

export const factsOf = (line: string): string[] => line.split(' · ')

/** For facts that were joined somewhere else. */
export const endLinesOnDots = (text: string): string => text.replaceAll(' · ', FACT_DOT)
