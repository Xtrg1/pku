import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing'
import { db as defaultDb, nextTime, type PkuDatabase } from '../db'
import { newId } from '../id'
import { trackSave } from '../save-status'
import { type Topic, topicSchema } from '../schemas/topic'

export const byOrder = (a: Topic, b: Topic) =>
  a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : a.id < b.id ? -1 : 1

export class TopicMoveError extends Error {}

export function topicsRepo(db: PkuDatabase = defaultDb) {
  const siblings = async (parentId: string | null) =>
    (await db.topics.filter((t) => t.parentId === parentId && t.deletedAt === null).toArray()).sort(byOrder)

  async function put(topic: Topic) {
    const record = topicSchema.parse({ ...topic, updatedAt: nextTime(topic.updatedAt) })
    await db.topics.put(record)
    await db.mark('topics', [record.id])
    return record
  }

  async function existing(id: string) {
    const topic = await db.topics.get(id)
    if (!topic || topic.deletedAt !== null) throw new Error('This topic no longer exists')
    return topic
  }

  const change = (id: string, patch: Partial<Pick<Topic, 'title' | 'favorite'>>) =>
    trackSave(() => db.write(async () => put({ ...(await existing(id)), ...patch })))

  return {
    /** Every topic that is not in the trash, in display order. */
    async all(): Promise<Topic[]> {
      return (await db.topics.filter((t) => t.deletedAt === null).toArray()).sort(byOrder)
    },
    async get(id: string): Promise<Topic | null> {
      const topic = await db.topics.get(id)
      return topic && topic.deletedAt === null ? topic : null
    },
    create(title: string, parentId: string | null): Promise<Topic> {
      return trackSave(() =>
        db.write(async () => {
          if (parentId) await existing(parentId)
          const last = (await siblings(parentId)).at(-1)
          return put({
            id: newId(), parentId, title, favorite: false, deletedAt: null, rev: 0,
            sortKey: generateKeyBetween(last?.sortKey ?? null, null),
            createdAt: Date.now(), updatedAt: 0,
          })
        }),
      )
    },
    rename: (id: string, title: string) => change(id, { title }),
    setFavorite: (id: string, favorite: boolean) => change(id, { favorite }),

    /** Moves under a new parent, to the end of its list. */
    move(id: string, parentId: string | null): Promise<void> {
      return trackSave(() =>
        db.write(async () => {
          const topic = await existing(id)
          if (topic.parentId === parentId) return
          for (let up = parentId; up !== null; ) {
            if (up === id) throw new TopicMoveError('A topic cannot be moved inside itself')
            up = (await existing(up)).parentId
          }
          const last = (await siblings(parentId)).at(-1)
          await put({ ...topic, parentId, sortKey: generateKeyBetween(last?.sortKey ?? null, null) })
        }),
      )
    },

    /** Swaps places with the neighbour above (-1) or below (1). */
    shift(id: string, by: -1 | 1): Promise<void> {
      return trackSave(() =>
        db.write(async () => {
          const topic = await existing(id)
          const list = await siblings(topic.parentId)
          const from = list.findIndex((t) => t.id === id)
          const to = from + by
          if (to < 0 || to >= list.length) return
          list.splice(from, 1)
          list.splice(to, 0, topic)
          const before = list[to - 1]?.sortKey ?? null
          const after = list[to + 1]?.sortKey ?? null
          if (before === null || after === null || before < after) {
            await put({ ...topic, sortKey: generateKeyBetween(before, after) })
            return
          }
          // Two devices can hand out the same key while offline. Give the whole list new ones.
          const keys = generateNKeysBetween(null, null, list.length)
          for (const [i, item] of list.entries()) await put({ ...item, sortKey: keys[i]! })
        }),
      )
    },
  }
}

export const topics = topicsRepo()
