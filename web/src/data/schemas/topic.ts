import { z } from 'zod'
import { recordBase } from './base'

/** A topic with no parent is a discipline. */
export const topicSchema = recordBase.extend({
  parentId: z.uuid().nullable(),
  title: z.string().trim().min(1).max(200),
  sortKey: z.string().min(1),
  favorite: z.boolean(),
})
export type Topic = z.infer<typeof topicSchema>
