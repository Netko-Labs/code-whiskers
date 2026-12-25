import { FACT_DOT } from './values'

/** For facts that were joined somewhere else. */
export const endLinesOnDots = (text: string): string => text.replaceAll(' · ', FACT_DOT)
