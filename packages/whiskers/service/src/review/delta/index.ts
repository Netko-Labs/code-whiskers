export {
  buildDeltaNote,
  buildDescriptionContext,
  buildRereadNote,
  fetchChange,
  fetchDeltaDiff,
} from './delta'
export { changeIn, knownAfter, mergedFiles, storedChange } from './fingerprint'
export { narrowDelta, takenBack } from './narrow'
export { isWrittenIn, placeAfter, placeSince } from './place'
export { sameChange } from './same'
export type {
  ChangeOfCommit,
  Compared,
  Delta,
  Place,
  ReadChange,
  SameChange,
  SecondLook,
} from './types'
