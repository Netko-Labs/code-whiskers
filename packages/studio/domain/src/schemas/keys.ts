import { z } from 'zod'
import { API_KEY_SCOPES } from '../values'

const API_KEY_NAME_MAX = 80

export const ApiKeyCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name it after where it will live.')
    .max(API_KEY_NAME_MAX, `Keep it under ${API_KEY_NAME_MAX} characters.`),
  scope: z.enum(API_KEY_SCOPES).default('read'),
})
export type ApiKeyCreate = z.infer<typeof ApiKeyCreateSchema>
