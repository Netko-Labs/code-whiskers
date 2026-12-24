import { originText, type ValueOriginProps } from './lib'

/** Says where a value comes from, so an env variable never wins quietly. */
export function ValueOrigin({ origin }: ValueOriginProps) {
  if (!origin) return null
  const { before, variable, after } = originText(origin)
  return (
    <>
      {before}
      {variable && <span className="font-mono text-foreground">{variable}</span>}
      {after}
    </>
  )
}
