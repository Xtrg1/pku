import { z } from 'zod'
import { articleSchema, revisionSchema } from '../schemas/article'
import { taggingSchema, tagSchema } from '../schemas/tag'
import { topicSchema } from '../schemas/topic'

export const BACKUP_FORMAT = 1

export const manifestSchema = z.object({
  app: z.literal('pku'),
  format: z.number().int().positive(),
  appVersion: z.string(),
  exportedAt: z.number().int().positive(),
})

export const backupDataSchema = z.object({
  topics: z.array(topicSchema),
  articles: z.array(articleSchema),
  revisions: z.array(revisionSchema),
  tags: z.array(tagSchema),
  taggings: z.array(taggingSchema),
})
export type BackupData = z.infer<typeof backupDataSchema>
export type Backup = { manifest: z.infer<typeof manifestSchema>; data: BackupData }
