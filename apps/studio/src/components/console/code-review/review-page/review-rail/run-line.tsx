import { CodeText } from '@/components/shared/prose'
import { formatInteger } from '@/components/shared/stats'
import { type ReviewProps, runSentence } from '../lib'

/** Which model read it, for how long and for how much: as much as the provider told. */
export function RunLine({ review }: ReviewProps) {
  const sentence = runSentence(review)
  if (!sentence) return null
  const { verifyModel, inputTokens, outputTokens } = review
  const tokens =
    inputTokens === null
      ? undefined
      : `${formatInteger(inputTokens)} tokens in, ${formatInteger(outputTokens ?? 0)} out`

  return (
    <p className="m-0 text-pretty text-2xs text-muted-foreground" title={tokens}>
      <CodeText>{sentence}</CodeText>
      {verifyModel && verifyModel !== review.model && (
        <CodeText>{` \`${verifyModel}\` checked what it found.`}</CodeText>
      )}
    </p>
  )
}
