import { z } from 'zod'

export const okSchema = z.object({ ok: z.boolean() })

export const createdSchema = z.object({ id: z.string() })
