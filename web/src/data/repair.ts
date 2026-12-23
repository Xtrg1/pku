import { nextTime, type PkuDatabase } from './db'
import type { Topic } from './schemas/topic'

/**
 * Joining data from two places can leave a topic inside itself, or an article in a topic that is gone.
 * Those would be stored but never shown. This puts them back in view. Call it inside `db.write`.
 */
export async function repairTree(db: PkuDatabase): Promise<void> {
  const topics = new Map((await db.topics.toArray()).map((t) => [t.id, t]))
  const changed = new Map<string, Topic>()
  const change = (topic: Topic, patch: Partial<Topic>) => {
    const next = { ...topic, ...patch, updatedAt: nextTime(topic.updatedAt) }
    topics.set(next.id, next)
    changed.set(next.id, next)
  }

  for (const id of topics.keys()) {
    const seen = new Set<string>()
    for (let at = id; ; ) {
      seen.add(at)
      const topic = topics.get(at)!
      if (topic.parentId === null) break
      if (!topics.has(topic.parentId) || seen.has(topic.parentId)) {
        change(topic, { parentId: null })
        break
      }
      at = topic.parentId
    }
  }

  const reviveFrom = (id: string | null) => {
    for (let at = id; at !== null; at = topics.get(at)!.parentId) {
      const topic = topics.get(at)!
      if (topic.deletedAt !== null) change(topic, { deletedAt: null })
    }
  }
  for (const topic of [...topics.values()]) if (topic.deletedAt === null) reviveFrom(topic.parentId)

  const lost: string[] = []
  await db.articles.each((article) => {
    if (article.topicId === null) return
    if (!topics.has(article.topicId)) lost.push(article.id)
    else if (article.deletedAt === null) reviveFrom(article.topicId)
  })
  for (const id of lost) {
    const article = (await db.articles.get(id))!
    await db.articles.put({ ...article, topicId: null, updatedAt: nextTime(article.updatedAt) })
  }

  await db.topics.bulkPut([...changed.values()])
  await db.mark('topics', [...changed.keys()])
  await db.mark('articles', lost)
}
