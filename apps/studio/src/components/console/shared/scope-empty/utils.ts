/** `subject` is a plural, as in "Alert rules". */
export function elsewhereSentence(subject: string, owner: string): string {
  return `${subject} belong to an organization, and ${owner} is not one of yours here.`
}
