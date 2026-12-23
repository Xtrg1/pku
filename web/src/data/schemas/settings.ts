import { z } from 'zod'

/** Settings belong to this device. They are never synced and never part of a backup. */
export const settingsSchema = z.object({
  textSize: z.enum(['small', 'medium', 'large']).catch('medium'),
  reduceMotion: z.boolean().catch(false),
  lastBackupAt: z.number().nullable().catch(null),
})
export type Settings = z.infer<typeof settingsSchema>
export const defaultSettings: Settings = { textSize: 'medium', reduceMotion: false, lastBackupAt: null }
