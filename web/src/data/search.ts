import MiniSearch from 'minisearch'
import { db as defaultDb, type PkuDatabase } from './db'
import type { Article } from './schemas/article'
import { fold, plainText } from './text'

type Doc = { id: string; title: string; tags: string; summary: string; text: string }
export type SearchHit =
  | { kind: 'article'; id: string; title: string; topicId: string | null; excerpt: string }
  | { kind: 'topic'; id: string; title: string; parentId: string | null }

const tokenize: (text: string) => string[] = MiniSearch.getDefault('tokenize')

/** The sentence around the first matching word, or the start of the text. */
export function excerpt(text: string, terms: string[], length = 140): string {
  const words = [...text.matchAll(/\S+/g)]
  const hit = words.find((w) => terms.some((term) => fold(w[0]).includes(term)))
  const start = hit && hit.index > 50 ? text.indexOf(' ', hit.index - 50) + 1 : 0
  const part = text.slice(start, start + length).trimEnd()
  return `${start > 0 ? '…' : ''}${part}${start + length < text.length ? '…' : ''}`
}

/** Lives in memory. Before each search it reads only what changed since the last one. */
export class SearchIndex {
  private index = new MiniSearch<Doc>({
    fields: ['title', 'tags', 'summary', 'text'],
    tokenize: (text) => tokenize(fold(text)),
    processTerm: (term) => term || null,
    searchOptions: {
      prefix: true,
      fuzzy: (term) => (term.length > 4 ? 0.2 : false),
      boost: { title: 4, tags: 3, summary: 2 },
      combineWith: 'AND',
    },
  })
  private seen = new Map<string, { updatedAt: number; tags: string }>()

  constructor(private readonly db: PkuDatabase = defaultDb) {}

  async refresh(): Promise<void> {
    const { db } = this
    await db.transaction('r', db.articles, db.tags, db.taggings, async () => {
      const names = new Map((await db.tags.toArray()).map((t) => [t.id, t.name]))
      const tagsOf = new Map<string, string>()
      for (const { targetId, tagId } of await db.taggings.toArray()) {
        tagsOf.set(targetId, `${tagsOf.get(targetId) ?? ''} ${names.get(tagId) ?? ''}`)
      }
      const live = new Set<string>()
      const changed: string[] = []
      await db.articles.orderBy('updatedAt').eachKey((updatedAt, { primaryKey }) => {
        live.add(primaryKey)
        const known = this.seen.get(primaryKey)
        if (known?.updatedAt !== updatedAt || known.tags !== (tagsOf.get(primaryKey) ?? '')) changed.push(primaryKey)
      })
      for (const id of this.seen.keys()) if (!live.has(id)) this.forget(id)
      for (const article of await db.articles.bulkGet(changed)) if (article) this.take(article, tagsOf.get(article.id) ?? '')
    })
  }

  private forget(id: string) {
    if (this.index.has(id)) this.index.discard(id)
    this.seen.delete(id)
  }

  private take(article: Article, tags: string) {
    this.forget(article.id)
    this.seen.set(article.id, { updatedAt: article.updatedAt, tags })
    if (article.deletedAt !== null) return
    this.index.add({
      id: article.id, title: article.title, tags, summary: article.summary,
      text: plainText(`${article.body}\n${article.notes}`),
    })
  }

  async search(query: string, limit = 20): Promise<SearchHit[]> {
    const terms = tokenize(fold(query)).filter(Boolean)
    if (terms.length === 0) return []
    await this.refresh()
    const topics = (await this.db.topics.filter((t) => t.deletedAt === null).toArray())
      .filter((t) => terms.every((term) => fold(t.title).includes(term)))
      .slice(0, 5)
    const found = await this.db.articles.bulkGet(this.index.search(query).slice(0, limit).map((r) => String(r.id)))
    return [
      ...topics.map((t) => ({ kind: 'topic' as const, id: t.id, title: t.title, parentId: t.parentId })),
      ...found.filter((a): a is Article => !!a).map((a) => ({
        kind: 'article' as const, id: a.id, title: a.title, topicId: a.topicId,
        excerpt: excerpt(plainText([a.summary, a.body, a.notes].filter(Boolean).join('\n')), terms),
      })),
    ]
  }
}

export const searchIndex = new SearchIndex()
