import { db as defaultDb, nextTime, type PkuDatabase } from '../db'
import { newId } from '../id'
import { trackSave } from '../save-status'
import { type Article, articleSchema, type ArticleText, type Revision, revisionSchema, textFields } from '../schemas/article'
import { linkedArticleIds } from '../text'

/** While someone keeps writing, a copy goes to the history this often. */
export const REVISION_INTERVAL = 10 * 60 * 1000

/** The stored text is not the one this edit started from, so saving would overwrite someone's words. */
export class ArticleConflictError extends Error {
  constructor(readonly current: Article) {
    super('This article was changed somewhere else')
  }
}

type Properties = Pick<Article, 'topicId' | 'difficulty' | 'learningStatus' | 'favorite'>

const textOf = (from: ArticleText): ArticleText => ({
  title: from.title, summary: from.summary, body: from.body, notes: from.notes,
})
export const sameText = (a: ArticleText, b: ArticleText) => textFields.every((f) => a[f] === b[f])
const isBlank = (text: ArticleText) => textFields.every((f) => text[f].trim() === '')

export function articlesRepo(db: PkuDatabase = defaultDb) {
  async function existing(id: string) {
    const article = await db.articles.get(id)
    if (!article || article.deletedAt !== null) throw new Error('This article no longer exists')
    return article
  }

  async function put(article: Article) {
    const record = articleSchema.parse({
      ...article,
      linkIds: linkedArticleIds(article.body).filter((id) => id !== article.id),
      updatedAt: nextTime(article.updatedAt),
    })
    await db.articles.put(record)
    await db.mark('articles', [record.id])
    return record
  }

  const latestRevision = (articleId: string) =>
    db.revisions.where('[articleId+createdAt]').between([articleId, 0], [articleId, Infinity]).last()

  /** Copies the current text into the history, unless the newest copy already says the same. */
  async function snapshot(article: Article, reason: Revision['reason']): Promise<boolean> {
    if (isBlank(article)) return false
    const last = await latestRevision(article.id)
    if (last && sameText(last, article)) return false
    const now = nextTime(last?.createdAt)
    const revision = revisionSchema.parse({
      ...textOf(article), id: newId(now), articleId: article.id, reason, versionAt: article.updatedAt,
      createdAt: now, updatedAt: now, deletedAt: null, rev: 0,
    })
    await db.revisions.add(revision)
    await db.mark('revisions', [revision.id])
    return true
  }

  return {
    snapshot,
    async get(id: string): Promise<Article | null> {
      const article = await db.articles.get(id)
      return article && article.deletedAt === null ? article : null
    },
    /** Every article that is not in the trash, newest change first. */
    async all(): Promise<Article[]> {
      const list = await db.articles.orderBy('updatedAt').reverse().toArray()
      return list.filter((a) => a.deletedAt === null)
    },
    async inTopic(topicId: string | null): Promise<Article[]> {
      const list = topicId === null
        ? await db.articles.filter((a) => a.topicId === null).toArray()
        : await db.articles.where('topicId').equals(topicId).toArray()
      return list.filter((a) => a.deletedAt === null).sort((a, b) => b.updatedAt - a.updatedAt)
    },
    async linksTo(id: string): Promise<Article[]> {
      return (await db.articles.where('linkIds').equals(id).toArray()).filter((a) => a.deletedAt === null)
    },
    async linkedFrom(ids: string[]): Promise<Article[]> {
      return (await db.articles.bulkGet(ids)).filter((a): a is Article => !!a && a.deletedAt === null)
    },

    create(topicId: string | null, title = ''): Promise<Article> {
      return trackSave(() =>
        db.write(() =>
          put({
            id: newId(), topicId, title, summary: '', body: '', notes: '', difficulty: null, learningStatus: 'new',
            favorite: false, linkIds: [], createdAt: Date.now(), updatedAt: 0, deletedAt: null, rev: 0,
          }),
        ),
      )
    },

    setProperties(id: string, patch: Partial<Properties>): Promise<Article> {
      return trackSave(() => db.write(async () => put({ ...(await existing(id)), ...patch })))
    },

    /**
     * Saves what was typed. `base` is the text the edit started from: if the stored text of an edited
     * field no longer matches it, nothing is written and the caller gets an ArticleConflictError.
     */
    saveText(id: string, edited: ArticleText, base: ArticleText): Promise<Article> {
      return trackSave(() =>
        db.write(async () => {
          const current = await existing(id)
          const next = { ...current }
          for (const field of textFields) {
            if (edited[field] === base[field] || edited[field] === current[field]) continue
            if (current[field] !== base[field]) throw new ArticleConflictError(current)
            next[field] = edited[field]
          }
          if (sameText(next, current)) return current
          const last = await latestRevision(id)
          if (!last || Date.now() - last.createdAt >= REVISION_INTERVAL) await snapshot(current, 'auto')
          return put(next)
        }),
      )
    },

    /** Used when the person chose their own text after a conflict. The other text stays in the history. */
    overwriteText(id: string, text: ArticleText): Promise<Article> {
      return trackSave(() =>
        db.write(async () => {
          const current = await existing(id)
          await snapshot(current, 'conflict')
          return put({ ...current, ...textOf(text) })
        }),
      )
    },

    /** For text that clashed and was never chosen: it must not be lost when the page closes. */
    keepCopy(id: string, text: ArticleText): Promise<boolean> {
      return trackSave(() => db.write(async () => snapshot({ ...(await existing(id)), ...textOf(text) }, 'conflict')))
    },

    /** Returns false when the newest version in the history already has this text. */
    saveVersion(id: string): Promise<boolean> {
      return trackSave(() => db.write(async () => snapshot(await existing(id), 'manual')))
    },
    async revisions(articleId: string): Promise<Revision[]> {
      return db.revisions.where('[articleId+createdAt]').between([articleId, 0], [articleId, Infinity]).reverse().toArray()
    },
    restoreRevision(revisionId: string): Promise<Article> {
      return trackSave(() =>
        db.write(async () => {
          const revision = await db.revisions.get(revisionId)
          if (!revision) throw new Error('This version no longer exists')
          const current = await existing(revision.articleId)
          await snapshot(current, 'restore')
          return put({ ...current, ...textOf(revision) })
        }),
      )
    },

    async markOpened(articleId: string): Promise<void> {
      await db.recents.put({ articleId, openedAt: Date.now() })
    },
    async recentlyOpened(limit = 8): Promise<Article[]> {
      const rows = await db.recents.orderBy('openedAt').reverse().toArray()
      const found = await db.articles.bulkGet(rows.map((r) => r.articleId))
      return found.filter((a): a is Article => !!a && a.deletedAt === null).slice(0, limit)
    },
  }
}

export const articles = articlesRepo()
