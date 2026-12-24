import { Fragment } from 'react'
import { type WrappedNameProps, wordsOf } from '../../lib'

/** A long name wraps after a separator before it breaks inside a word, and is never cut. */
export function WrappedName({ name }: WrappedNameProps) {
  return (
    <span className="wrap-anywhere">
      {wordsOf(name).map((word, index) => (
        <Fragment key={index}>
          {index > 0 && <wbr />}
          {word}
        </Fragment>
      ))}
    </span>
  )
}
