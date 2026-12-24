import { PULL_REQUEST, ROUNDS } from './lib'
import { LoopNote } from './loop-note'
import { LoopRing } from './loop-ring'

/** The product in one picture: every push is a stroke, and the ring closes once nothing is left. */
export function SignInLoop() {
  return (
    <figure aria-hidden inert className="@container m-0">
      <div className="relative flex flex-col gap-4 @max-2xl:max-w-md @2xl:mr-45">
        <LoopRing />
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {[PULL_REQUEST, ...ROUNDS].map((note, order) => (
            <LoopNote key={note.corner} note={note} order={order} />
          ))}
        </ol>
      </div>
    </figure>
  )
}
