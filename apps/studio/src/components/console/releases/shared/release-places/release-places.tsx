import { cn } from '@code-whiskers/ui/lib/utils'
import { FACT_DOT } from '@/shared/facts'
import { placesOf, type ReleasePlacesProps } from './lib'

/** Where it runs, in words; hover says whether a deploy or only its events put it there. */
export function ReleasePlaces({ environments, className }: ReleasePlacesProps) {
  const phrases = placesOf(environments)
  if (phrases.length === 0) return <span className={className}>Not deployed</span>

  return (
    <span className={className}>
      {phrases.map(({ text, isLive, detail }, index) => (
        <span key={text} title={detail} className={cn(isLive && 'text-foreground')}>
          {index > 0 && FACT_DOT}
          {index > 0 ? text.toLowerCase() : text}
        </span>
      ))}
    </span>
  )
}
