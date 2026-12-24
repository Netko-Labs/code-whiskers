/** A blank value is an unset one. */
export function setting(env: NodeJS.ProcessEnv, name: string): string | undefined {
  const value = env[name]?.trim()
  return value ? value : undefined
}

export function numeric(env: NodeJS.ProcessEnv, name: string): number | undefined {
  const value = setting(env, name)
  return value === undefined ? undefined : Number(value)
}
