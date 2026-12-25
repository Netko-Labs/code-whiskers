import type { input, ZodType } from 'zod'

/** As JSON carries it. A field that may be missing is written as one that may be undefined. */
type Json<T> = T extends Date
  ? string
  : T extends readonly (infer Item)[]
    ? Json<Item>[]
    : T extends object
      ? { [Key in keyof Required<T>]: Json<T[Key]> }
      : T

/** Every field a schema names, also one with a default: that would hide that nobody sends it. */
type Named<T> = T extends readonly (infer Item)[]
  ? Named<Item>[]
  : T extends object
    ? { [Key in keyof Required<T>]: Named<T[Key]> }
    : T

/** `any` and `never` would fit every schema. */
export type Known<T> = 0 extends 1 & T ? 'untyped' : [T] extends [never] ? 'no answer' : T

/** Without the refusals, which hold an `error` and nothing else: guarded routes type them as a 200. */
type Taken<T> = T extends { error: unknown }
  ? [T[Exclude<keyof T, 'error'>]] extends [undefined]
    ? never
    : T
  : T

/** What a route of the worker sends when all is well. */
export type Answer<Route extends { response: { 200: unknown } }> = Json<
  Known<Taken<Route['response'][200]>>
>

/** Compiles as long as the answer holds every field the schema names, in a form it takes. */
export type Reads<Schema extends ZodType, Sent extends Named<input<Schema>>> = [Schema, Sent]

/** Compiles as long as the route's query knows every name. One it does not know narrows nothing. */
export type Knows<Name extends keyof Route['query'], Route extends { query: object }> = [
  Name,
  Route,
]

/** Compiles as long as the schema takes what is sent to it. */
export type Takes<Schema extends ZodType, Sent extends input<Schema>> = [Schema, Sent]

/** Compiles as long as whoever reads without a schema is given what it counts on. */
export type Fits<Read, Sent extends Read> = [Read, Sent]
