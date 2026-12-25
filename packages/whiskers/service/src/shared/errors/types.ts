/** Octokit's errors say `status`, the AI SDK's `statusCode`. */
export type HttpFailure = {
  status?: number
  statusCode?: number
}
