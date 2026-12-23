import { z } from 'zod'
import { recordBase } from './base'

export const learningStatuses = ['new', 'learning', 'reviewing', 'understood'] as const
export type LearningStatus = (typeof learningStatuses)[number]

/** The parts a person writes. Revisions keep a full copy of these. */
export const articleTextSchema = z.object({
  title: z.string().max(300),
  summary: z.string().max(5_000),
  body: z.string().max(2_000_000),
  notes: z.string().max(500_000),
})
export type ArticleText = z.infer<typeof articleTextSchema>
export const textFields = ['title', 'summary', 'body', 'notes'] as const satisfies readonly (keyof ArticleText)[]

export const articleSchema = recordBase.extend(articleTextSchema.shape).extend({
  /** null means the article has not been sorted into a topic yet. */
  topicId: z.uuid().nullable(),
  difficulty: z.number().int().min(1).max(5).nullable(),
  learningStatus: z.enum(learningStatuses),
  favorite: z.boolean(),
  /** Taken from the links in `body` on every save. Never edited directly. */
  linkIds: z.array(z.uuid()),
})
export type Article = z.infer<typeof articleSchema>

export const revisionReasons = ['auto', 'manual', 'restore', 'import', 'conflict'] as const

export const revisionSchema = recordBase.extend(articleTextSchema.shape).extend({
  articleId: z.uuid(),
  reason: z.enum(revisionReasons),
  /** When this text was last the current one. `createdAt` is when the copy was made. */
  versionAt: z.number().int().nonnegative(),
})
export type Revision = z.infer<typeof revisionSchema>
