import { db as defaultDb, type PkuDatabase } from '../db'
import { trackSave } from '../save-status'
import { type Topic, topicSchema } from '../schemas/topic'

const byOrder = (a: Topic, b: Topic) =>
  a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : a.id < b.id ? -1 : 1

export function topicsRepo(db: PkuDatabase = defaultDb) {
  return {
    async disciplines(): Promise<Topic[]> {
      const roots = await db.topics.filter((t) => t.parentId === null && t.deletedAt === null).toArray()
      return roots.sort(byOrder)
    },

    /** Validates, then stores the record and its sync marker together: both are saved or neither is. */
    save(topic: Topic): Promise<Topic> {
      return trackSave(async () => {
        const record = topicSchema.parse({ ...topic, updatedAt: Date.now() })
        await db.transaction('rw', db.topics, db.outbox, async () => {
          await db.topics.put(record)
          await db.outbox.put({ table: 'topics', recordId: record.id, changedAt: record.updatedAt })
        })
        return record
      })
    },
  }
}

export const topics = topicsRepo()
