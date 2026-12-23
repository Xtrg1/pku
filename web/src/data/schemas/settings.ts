import { z } from 'zod'

/** Settings belong to this device and are never synced. */
export const settingsSchema = z.object({
  textSize: z.enum(['small', 'medium', 'large']).catch('medium'),
  reduceMotion: z.boolean().catch(false),
})
export type Settings = z.infer<typeof settingsSchema>
export const defaultSettings: Settings = { textSize: 'medium', reduceMotion: false }
