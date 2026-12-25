import { QUESTION_REFUSED } from './constants'

/** A response the server sent, so the server's own error hook already saw what went wrong. */
export class ResponseError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'ResponseError'
  }
}

/** Keeps what never got an answer: network failures, schema drift, render bugs. */
export const isReportableQueryError = (error: unknown): boolean => !(error instanceof ResponseError)

/** 404: gone, or someone else's. 422: never an id at all. Any other failure says nothing of the thing. */
export const isNotFound = (error: unknown): boolean =>
  error instanceof ResponseError && (error.status === 404 || error.status === 422)

/** Nothing came back, or only that something broke. A refusal is an answer. */
export const isNoAnswer = (error: unknown): boolean =>
  error instanceof ResponseError ? error.status >= 500 : error instanceof TypeError

/** The server answered, and the answer was no. */
export const isRefusal = (error: unknown): error is ResponseError =>
  error instanceof ResponseError && error.status < 500

/** The same question gets the same no, however often it is asked: only another one can help. */
export const isQuestionRefused = (error: unknown): boolean =>
  error instanceof ResponseError && QUESTION_REFUSED.has(error.status)

/** 401: nobody is signed in. 403: signed in, but not let in. Asking again gets the same answer. */
export const isAccessRefusal = (error: unknown): boolean =>
  error instanceof ResponseError && (error.status === 401 || error.status === 403)
