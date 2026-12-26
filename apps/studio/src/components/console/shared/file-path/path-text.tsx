import { foldersOf, PATH_PART, type PathTextProps } from './lib'

/**
 * A line ends after a folder. Not at the hyphen of a name, where nobody could tell whether it belongs
 * to it, and inside a name only where that is longer than the line.
 */
export function PathText({ path }: PathTextProps) {
  return foldersOf(path).map((folder, index) => (
    <span key={index} className={PATH_PART}>
      {folder}
    </span>
  ))
}
