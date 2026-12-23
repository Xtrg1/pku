import { db as defaultDb, type PkuDatabase } from '../db'
import { trackSave } from '../save-status'
import { defaultSettings, type Settings, settingsSchema } from '../schemas/settings'

export function settingsRepo(db: PkuDatabase = defaultDb) {
  return {
    async get(): Promise<Settings> {
      const rows = await db.settings.toArray()
      return settingsSchema.parse({ ...defaultSettings, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) })
    },
    set<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
      return trackSave(async () => {
        await db.settings.put({ key, value })
      })
    },
  }
}

export const settings = settingsRepo()
