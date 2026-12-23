import { db as defaultDb, nextTime, type PkuDatabase } from '../db'
import { trackSave } from '../save-status'
import type { Article } from '../schemas/article'
import type { Topic } from '../schemas/topic'

export type TrashItem =
  | { kind: 'topic'; id: string; title: string; deletedAt: number; topics: number; articles: number }
  | { kind: 'article'; id: string; title: string; deletedAt: number }

export function trashRepo(db: PkuDatabase = defaultDb) {
  /** The topic and everything below it that `keep` accepts. */
  async function subtree(root: Topic, keep: (item: Topic | Article) => boolean) {
    const all = await db.topics.toArray()
    const topics = [root]
    for (let i = 0; i < topics.length; i++) {
      topics.push(...all.filter((t) => t.parentId === topics[i]!.id && keep(t)))
    }
    const articles = (await db.articles.where('topicId').anyOf(topics.map((t) => t.id)).toArray()).filter(keep)
    return { topics, articles }
  }

  async function setDeleted(topics: Topic[], articles: Article[], deletedAt: number | null) {
    const stamp = <T extends Topic | Article>(item: T): T => ({ ...item, deletedAt, updatedAt: nextTime(item.updatedAt) })
    await db.topics.bulkPut(topics.map(stamp))
    await db.articles.bulkPut(articles.map(stamp))
    await db.mark('topics', topics.map((t) => t.id))
    await db.mark('articles', articles.map((a) => a.id))
  }

  async function eraseArticles(ids: string[]) {
    const revisions = await db.revisions.where('articleId').anyOf(ids).primaryKeys()
    const taggings = await db.taggings.where('targetId').anyOf(ids).primaryKeys()
    await db.revisions.bulkDelete(revisions)
    await db.taggings.bulkDelete(taggings)
    await db.articles.bulkDelete(ids)
    await db.recents.bulkDelete(ids)
    await db.mark('revisions', revisions, 'delete')
    await db.mark('taggings', taggings, 'delete')
    await db.mark('articles', ids, 'delete')
  }

  /** A deleted topic brought its contents along at the same moment, so they share one time. */
  const together = (time: number) => (item: Topic | Article) => item.deletedAt === time

  const repo = {
    trashArticle(id: string): Promise<void> {
      return trackSave(() =>
        db.write(async () => {
          const article = await db.articles.get(id)
          if (article && article.deletedAt === null) await setDeleted([], [article], Date.now())
        }),
      )
    },
    trashTopic(id: string): Promise<void> {
      return trackSave(() =>
        db.write(async () => {
          const topic = await db.topics.get(id)
          if (!topic || topic.deletedAt !== null) return
          const { topics, articles } = await subtree(topic, (item) => item.deletedAt === null)
          // Must differ from every earlier deletion, or restoring one would restore the other.
          const latest = Math.max(0, ...(await repo.list()).map((item) => item.deletedAt))
          await setDeleted(topics, articles, nextTime(latest))
        }),
      )
    },

    /** What the person deleted, newest first. Contents of a deleted topic are counted, not listed. */
    async list(): Promise<TrashItem[]> {
      const topics = await db.topics.filter((t) => t.deletedAt !== null).toArray()
      const articles = await db.articles.filter((a) => a.deletedAt !== null).toArray()
      const timeOf = new Map(topics.map((t) => [t.id, t.deletedAt]))
      const cameWithParent = (parentId: string | null, time: number | null) =>
        parentId !== null && timeOf.get(parentId) === time
      const items: TrashItem[] = []
      for (const topic of topics) {
        if (cameWithParent(topic.parentId, topic.deletedAt)) continue
        const inside = await subtree(topic, together(topic.deletedAt!))
        items.push({
          kind: 'topic', id: topic.id, title: topic.title, deletedAt: topic.deletedAt!,
          topics: inside.topics.length - 1, articles: inside.articles.length,
        })
      }
      for (const article of articles) {
        if (cameWithParent(article.topicId, article.deletedAt)) continue
        items.push({ kind: 'article', id: article.id, title: article.title, deletedAt: article.deletedAt! })
      }
      return items.sort((a, b) => b.deletedAt - a.deletedAt)
    },

    /** Also brings back the topics above it, so that it returns to where it was. */
    restore(item: Pick<TrashItem, 'kind' | 'id'>): Promise<void> {
      return trackSave(() =>
        db.write(async () => {
          let topics: Topic[] = []
          let articles: Article[] = []
          let parentId: string | null
          if (item.kind === 'topic') {
            const topic = await db.topics.get(item.id)
            if (!topic || topic.deletedAt === null) return
            ;({ topics, articles } = await subtree(topic, together(topic.deletedAt)))
            parentId = topic.parentId
          } else {
            const article = await db.articles.get(item.id)
            if (!article || article.deletedAt === null) return
            articles = [article]
            parentId = article.topicId
          }
          while (parentId !== null) {
            const parent: Topic | undefined = await db.topics.get(parentId)
            if (!parent) break
            if (parent.deletedAt !== null) topics.push(parent)
            parentId = parent.parentId
          }
          await setDeleted(topics, articles, null)
        }),
      )
    },

    /** Cannot be undone. Whatever is below a topic in the trash goes with it. */
    erase(item: Pick<TrashItem, 'kind' | 'id'>): Promise<void> {
      return trackSave(() =>
        db.write(async () => {
          if (item.kind === 'article') {
            const article = await db.articles.get(item.id)
            if (article && article.deletedAt !== null) await eraseArticles([article.id])
            return
          }
          const topic = await db.topics.get(item.id)
          if (!topic || topic.deletedAt === null) return
          const { topics, articles } = await subtree(topic, (i) => i.deletedAt !== null)
          await eraseArticles(articles.map((a) => a.id))
          const ids = topics.map((t) => t.id)
          await db.topics.bulkDelete(ids)
          await db.mark('topics', ids, 'delete')
        }),
      )
    },
    async empty(): Promise<void> {
      for (const item of await repo.list()) await repo.erase(item)
    },
  }
  return repo
}

export const trash = trashRepo()
