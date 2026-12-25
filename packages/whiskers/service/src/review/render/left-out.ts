import type { ContractFinding, IncompleteReview } from '@code-whiskers/whiskers-domain'
import { plural } from '../../shared/words'
import { BOT_NAME, MAX_NAMED_NOTES } from './constants'
import { bullet, collapsed } from './text'
import type { StoredNote } from './types'

/**
 * Next to a verdict, so that "0 open blockers" is not read as "nothing left to do". Into how many
 * sections a long file would have gone tells the reader nothing.
 */
export function incompleteNote(incomplete: IncompleteReview | undefined): string {
  if (!incomplete) return ''
  const { skipped, total, reason, files, more_files: more = 0 } = incomplete
  return reason === 'too_long'
    ? `${plural(files.length + more, 'file')} not read in full`
    : `${skipped} of ${plural(total, 'section')} could not be reviewed`
}

function named(notes: StoredNote[], title: string, advice: string): string {
  if (notes.length === 0) return ''
  const shown = notes.slice(0, MAX_NAMED_NOTES).map(({ body }) => bullet(body))
  const hidden = notes.length - shown.length
  if (hidden > 0) shown.push(`- Plus ${hidden} more.`)
  return collapsed(
    title,
    `${shown.join('\n')}\n\n${advice} under Memory in the ${BOT_NAME} console.`,
  )
}

/**
 * Breaking a team rule blocks a merge, and a finding the team silenced comes back when nobody read
 * the note about it: both are named. Of the other notes a count is enough.
 */
export function skippedNotes(notes: StoredNote[] = []): string[] {
  const rules = notes.filter(({ kind }) => kind === 'rule')
  const silenced = notes.filter(({ kind }) => kind === 'dont_flag')
  const others = notes.length - rules.length - silenced.length
  return [
    named(
      rules,
      `${plural(rules.length, 'team rule')} did not fit and ${rules.length === 1 ? 'was' : 'were'} not checked`,
      'Shorten rules, merge them or limit them to folders',
    ),
    named(
      silenced,
      `${plural(silenced.length, '“do not flag” note')} did not fit, so what ${silenced.length === 1 ? 'it silences' : 'they silence'} may come back`,
      'Merge notes or limit them to folders',
    ),
    others > 0 ? `<sub>${plural(others, 'more note')} from team memory did not fit</sub>` : '',
  ].filter(Boolean)
}

/** What the code still lacks for the blockers that were checked again. */
export function stillMissingNote(blockers: ContractFinding[]): string {
  const missing = blockers.flatMap(({ title, still_missing: reason }) =>
    reason ? bullet(`**${title}** — ${reason}`) : [],
  )
  return missing.length > 0 ? `Checked again, and still missing:\n\n${missing.join('\n')}` : ''
}

/** Blockers of earlier rounds nobody could look at again: they still count, and here is why. */
export function uncheckedNote(reasons: string[] = []): string {
  if (reasons.length === 0) return ''
  const why = [...new Set(reasons)].filter(Boolean).join('; ')
  const stay = reasons.length === 1 ? 'stays' : 'stay'
  return `_${plural(reasons.length, 'earlier blocker')} could not be checked again and ${stay} open${why && `: ${why}`}._`
}

/** Below a contract that was cut to fit in a check: the JSON alone would read as all there is. */
export function cutNote(blockers: number, suggestions: number): string {
  const missing = [
    blockers > 0 ? plural(blockers, 'blocker') : '',
    suggestions > 0 ? plural(suggestions, 'suggestion') : '',
  ].filter(Boolean)
  return missing.length > 0
    ? `\n\nLeft out to fit in a check: ${missing.join(', ')}. \`get_findings\` and the ${BOT_NAME} console have everything.`
    : ''
}
