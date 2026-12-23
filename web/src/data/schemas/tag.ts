import { z } from 'zod'
import { recordBase } from './base'

export const tagSchema = recordBase.extend({ name: z.string().trim().min(1).max(60) })
export type Tag = z.infer<typeof tagSchema>

export const taggingSchema = recordBase.extend({
  tagId: z.uuid(),
  targetType: z.enum(['article']),
  targetId: z.uuid(),
})
export type Tagging = z.infer<typeof taggingSchema>
