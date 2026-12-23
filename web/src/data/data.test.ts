import Dexie from 'dexie'
import { strFromU8, unzipSync, zipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ArticleDraft } from './article-draft'
import { createBackup, safeFileName } from './backup/export'
import { BackupError, importBackup, planImport, readBackup } from './backup/import'
import { PkuDatabase } from './db'
import { newId } from './id'
import { ArticleConflictError, articlesRepo, REVISION_INTERVAL } from './repos/articles'
import { settingsRepo } from './repos/settings'
import { tagsRepo } from './repos/tags'
import { TopicMoveError, topicsRepo } from './repos/topics'
import { trashRepo } from './repos/trash'
import { getSaveState } from './save-status'
import type { Article, ArticleText } from './schemas/article'
import { SearchIndex } from './search'
import { articleLinkMarkdown, fold, linkedArticleIds, plainText } from './text'

const text = (over: Partial<ArticleText> = {}): ArticleText => ({ title: '', summary: '', body: '', notes: '', ...over })
const opened: PkuDatabase[] = []

function open(name = `test-${newId()}`) {
  const db = new PkuDatabase(name)
  opened.push(db)
  return { db, topics: topicsRepo(db), articles: articlesRepo(db), tags: tagsRepo(db), trash: trashRepo(db), search: new SearchIndex(db) }
}
const blobOf = async (db: PkuDatabase) => new Blob([await createBackup(db)])

let pku: ReturnType<typeof open>
beforeEach(() => {
  pku = open()
})
afterEach(async () => {
  vi.useRealTimers()
  await Promise.all(opened.splice(0).map((db) => db.delete()))
})

describe('first start', () => {
  it('creates the 15 disciplines in the order of the brief and marks them for sync', async () => {
    const list = await pku.topics.all()
    expect(list).toHaveLength(15)
    expect(list[0]?.title).toBe('Psychology & Neuroscience')
    expect(list[14]?.title).toBe('Automotive Engineering')
    expect(await pku.db.outbox.count()).toBe(15)
  })

  it('upgrades a phase 2 database without losing anything', async () => {
    const name = `old-${newId()}`
    const old = new Dexie(name)
    old.version(1).stores({ topics: 'id, parentId, updatedAt', outbox: '[table+recordId], changedAt', settings: 'key' })
    const topic = { id: newId(), parentId: null, title: 'Mine', sortKey: 'a0', createdAt: 5, updatedAt: 9, deletedAt: null, rev: 0 }
    const pristine = { ...topic, id: newId(), title: 'Seed', sortKey: 'a1', updatedAt: 5 }
    await old.table('topics').bulkAdd([topic, pristine])
    await old.table('outbox').add({ table: 'topics', recordId: topic.id, changedAt: 9 })
    await old.table('settings').add({ key: 'textSize', value: 'large' })
    old.close()
    const { db, topics } = open(name)
    expect(await topics.all()).toEqual([
      { ...topic, favorite: false },
      { ...pristine, favorite: false, createdAt: 0, updatedAt: 0 },
    ])
    expect((await db.outbox.toArray())[0]).toMatchObject({ op: 'put' })
    expect((await settingsRepo(db).get()).textSize).toBe('large')
  })
})

describe('topics', () => {
  it('nests to any depth and refuses to move a topic inside itself', async () => {
    const chain = [await pku.topics.create('Level 0', null)]
    for (let i = 1; i < 30; i++) chain.push(await pku.topics.create(`Level ${i}`, chain[i - 1]!.id))
    await expect(pku.topics.move(chain[0]!.id, chain[29]!.id)).rejects.toThrow(TopicMoveError)
    await expect(pku.topics.move(chain[3]!.id, chain[3]!.id)).rejects.toThrow(TopicMoveError)
    await pku.topics.move(chain[20]!.id, null)
    expect((await pku.topics.get(chain[20]!.id))?.parentId).toBeNull()
  })

  it('reorders, also when two neighbours share a sort key', async () => {
    const parent = await pku.topics.create('P', null)
    const made = []
    for (const title of ['A', 'B', 'C', 'D']) made.push(await pku.topics.create(title, parent.id))
    const order = async () => (await pku.topics.all()).filter((t) => t.parentId === parent.id).map((t) => t.title).join('')
    await pku.topics.shift(made[2]!.id, -1)
    expect(await order()).toBe('ACBD')
    await pku.topics.shift(made[0]!.id, -1)
    expect(await order()).toBe('ACBD')
    await pku.db.topics.where('parentId').equals(parent.id).modify({ sortKey: 'a5' })
    const before = await order()
    await pku.topics.shift((await pku.topics.all()).find((t) => t.title === before[3])!.id, -1)
    expect(await order()).toBe(before[0]! + before[1]! + before[3]! + before[2]!)
  })

  it('refuses an empty name and reports the failure', async () => {
    const [first] = await pku.topics.all()
    await expect(pku.topics.rename(first!.id, '   ')).rejects.toThrow()
    expect((await pku.topics.get(first!.id))?.title).toBe(first!.title)
    expect(getSaveState()).toBe('failed')
  })

  it('saves nothing when the sync marker cannot be written', async () => {
    const [first] = await pku.topics.all()
    pku.db.outbox.hook('updating', () => {
      throw new Error('disk full')
    })
    await expect(pku.topics.rename(first!.id, 'Changed')).rejects.toThrow()
    expect((await pku.topics.get(first!.id))?.title).toBe(first!.title)
  })
})

describe('articles', () => {
  it('keeps one sync marker per record however often it is edited', async () => {
    let a = await pku.articles.create(null, 'One')
    for (const title of ['Two', 'Three']) a = await pku.articles.saveText(a.id, { ...a, title }, a)
    expect(a.title).toBe('Three')
    expect(await pku.db.outbox.where('[table+recordId]').equals(['articles', a.id]).count()).toBe(1)
  })

  it('never writes over text it has not seen, but merges edits to different fields', async () => {
    const start = await pku.articles.create(null, 'T')
    await pku.articles.saveText(start.id, { ...start, body: 'from tab 1' }, start)
    await expect(pku.articles.saveText(start.id, { ...start, body: 'from tab 2' }, start)).rejects.toThrow(ArticleConflictError)
    const merged = await pku.articles.saveText(start.id, { ...start, notes: 'a note' }, start)
    expect(merged).toMatchObject({ body: 'from tab 1', notes: 'a note' })
  })

  it('keeps the losing text in the history when the person picks their own', async () => {
    const start = await pku.articles.create(null, 'T')
    await pku.articles.saveText(start.id, { ...start, body: 'theirs' }, start)
    const mine = await pku.articles.overwriteText(start.id, text({ title: 'T', body: 'mine' }))
    expect(mine.body).toBe('mine')
    expect((await pku.articles.revisions(start.id))[0]).toMatchObject({ body: 'theirs', reason: 'conflict' })
  })

  it('copies the text to the history before a new round of edits, not on every save', async () => {
    vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ['Date'] })
    let a = await pku.articles.create(null, 'T')
    const type = async (body: string) => (a = await pku.articles.saveText(a.id, { ...a, body }, a))
    await type('1')
    await type('12')
    await type('123')
    expect(await pku.articles.revisions(a.id)).toHaveLength(1)
    vi.setSystemTime(1_800_000_000_000 + REVISION_INTERVAL + 1000)
    await type('1234')
    await type('12345')
    const bodies = (await pku.articles.revisions(a.id)).map((r) => r.body)
    expect(bodies).toEqual(['123', ''])
  })

  it('restores an old version and can go back again', async () => {
    let a = await pku.articles.create(null, 'T')
    a = await pku.articles.saveText(a.id, { ...a, body: 'good' }, a)
    expect(await pku.articles.saveVersion(a.id)).toBe(true)
    expect(await pku.articles.saveVersion(a.id)).toBe(false)
    a = await pku.articles.saveText(a.id, { ...a, body: 'bad' }, a)
    const good = (await pku.articles.revisions(a.id)).find((r) => r.body === 'good')!
    expect((await pku.articles.restoreRevision(good.id)).body).toBe('good')
    expect((await pku.articles.revisions(a.id))[0]).toMatchObject({ body: 'bad', reason: 'restore' })
  })

  it('knows which articles link here, and forgets when the link goes', async () => {
    const target = await pku.articles.create(null, 'Target [draft]')
    let from = await pku.articles.create(null, 'From')
    const link = articleLinkMarkdown(target.title, target.id)
    from = await pku.articles.saveText(from.id, { ...from, body: `See ${link} and ${link}.` }, from)
    expect(from.linkIds).toEqual([target.id])
    expect((await pku.articles.linksTo(target.id)).map((a) => a.id)).toEqual([from.id])
    await pku.articles.saveText(from.id, { ...from, body: 'Nothing' }, from)
    expect(await pku.articles.linksTo(target.id)).toEqual([])
  })
})

describe('draft', () => {
  const draftOf = (a: Article, save = pku.articles) => new ArticleDraft(a, (e, b) => save.saveText(a.id, e, b), 5)

  it('stores everything typed, including while a save is running', async () => {
    const a = await pku.articles.create(null, 'T')
    const draft = draftOf(a)
    draft.edit({ body: 'a' })
    const first = draft.flush()
    draft.edit({ body: 'ab' })
    await first
    await draft.flush()
    expect((await pku.articles.get(a.id))?.body).toBe('ab')
  })

  it('saves by itself after a pause', async () => {
    const a = await pku.articles.create(null, 'T')
    draftOf(a).edit({ body: 'typed' })
    await vi.waitFor(async () => expect((await pku.articles.get(a.id))?.body).toBe('typed'))
  })

  it('takes in outside changes only where nothing is being typed', async () => {
    const a = await pku.articles.create(null, 'T')
    const draft = draftOf(a)
    draft.edit({ body: 'mine' })
    draft.receive(await pku.articles.saveText(a.id, { ...a, title: 'New title' }, a))
    expect(draft.getState().text).toMatchObject({ title: 'New title', body: 'mine' })
    await draft.flush()
    expect(await pku.articles.get(a.id)).toMatchObject({ title: 'New title', body: 'mine' })
  })

  it('stops and shows both texts when they clash', async () => {
    const a = await pku.articles.create(null, 'T')
    const draft = draftOf(a)
    await pku.articles.saveText(a.id, { ...a, body: 'other tab' }, a)
    draft.edit({ body: 'mine' })
    await draft.flush()
    expect(draft.getState().conflict?.body).toBe('other tab')
    expect(draft.getState().text.body).toBe('mine')
    expect((await pku.articles.get(a.id))?.body).toBe('other tab')
  })

  it('tries again after a failed save', async () => {
    const a = await pku.articles.create(null, 'T')
    let fail = true
    const draft = new ArticleDraft(a, (e, b) => (fail ? Promise.reject(new Error('disk')) : pku.articles.saveText(a.id, e, b)), 9999)
    draft.edit({ body: 'x' })
    await expect(draft.flush()).rejects.toThrow('disk')
    fail = false
    await draft.flush()
    expect((await pku.articles.get(a.id))?.body).toBe('x')
  })
})

describe('tags', () => {
  it('reuses a tag written differently, joins two tags, and removes one', async () => {
    const a = await pku.articles.create(null, 'A')
    const b = await pku.articles.create(null, 'B')
    await pku.tags.addToArticle(a.id, "O'zbek")
    await pku.tags.addToArticle(b.id, 'oʻzbek ')
    await pku.tags.addToArticle(b.id, 'tarix')
    expect((await pku.tags.all()).map((t) => t.name)).toEqual(["O'zbek", 'tarix'])
    const [uz, tarix] = await pku.tags.all()
    const kept = await pku.tags.rename(tarix!.id, 'OZBEK')
    expect(kept.id).toBe(uz!.id)
    expect(await pku.tags.articleIds(uz!.id)).toHaveLength(2)
    await pku.tags.remove(uz!.id)
    expect(await pku.tags.ofArticle(a.id)).toEqual([])
    expect(await pku.articles.get(a.id)).not.toBeNull()
  })
})

describe('trash', () => {
  it('brings back exactly what went with a topic', async () => {
    const top = await pku.topics.create('Top', null)
    const sub = await pku.topics.create('Sub', top.id)
    const early = await pku.articles.create(sub.id, 'Deleted earlier')
    const kept = await pku.articles.create(sub.id, 'Inside')
    await pku.trash.trashArticle(early.id)
    await pku.trash.trashTopic(top.id)
    const list = await pku.trash.list()
    expect(list).toHaveLength(2)
    expect(list[0]).toMatchObject({ kind: 'topic', title: 'Top', topics: 1, articles: 1 })
    await pku.trash.restore(list[0]!)
    expect(await pku.articles.get(kept.id)).not.toBeNull()
    expect(await pku.articles.get(early.id)).toBeNull()
  })

  it('restores the topics above an article too', async () => {
    const top = await pku.topics.create('Top', null)
    const a = await pku.articles.create(top.id, 'A')
    await pku.trash.trashArticle(a.id)
    await pku.trash.trashTopic(top.id)
    await pku.trash.restore({ kind: 'article', id: a.id })
    expect(await pku.topics.get(top.id)).not.toBeNull()
    expect(await pku.trash.list()).toEqual([])
  })

  it('erases an article with its history and leaves a delete marker', async () => {
    const top = await pku.topics.create('Top', null)
    let a = await pku.articles.create(top.id, 'A')
    a = await pku.articles.saveText(a.id, { ...a, body: 'x' }, a)
    await pku.tags.addToArticle(a.id, 't')
    await pku.trash.trashTopic(top.id)
    await pku.trash.empty()
    expect(await pku.db.articles.count()).toBe(0)
    expect(await pku.db.revisions.count()).toBe(0)
    expect(await pku.db.taggings.count()).toBe(0)
    expect(await pku.db.outbox.get(['articles', a.id])).toMatchObject({ op: 'delete' })
    expect(await pku.topics.all()).toHaveLength(15)
  })
})

describe('search', () => {
  it('finds by word start, typo, tag, note and Uzbek spelling, and follows changes', async () => {
    let a = await pku.articles.create(null, 'Working memory')
    a = await pku.articles.saveText(a.id, { ...a, body: 'Miqdori **cheklangan**.', notes: 'Oʻqish uchun muhim' }, a)
    await pku.tags.addToArticle(a.id, 'cognition')
    const ids = async (q: string) => (await pku.search.search(q)).map((h) => h.id)
    for (const q of ['work', 'memry', 'cogni', "o'qish", 'CHEKLANGAN', 'memory miqdori']) {
      expect(await ids(q), q).toEqual([a.id])
    }
    expect(await ids('nothing')).toEqual([])
    a = await pku.articles.saveText(a.id, { ...a, body: 'boshqa' }, a)
    expect(await ids('cheklangan')).toEqual([])
    await pku.trash.trashArticle(a.id)
    expect(await ids('work')).toEqual([])
    await pku.trash.empty()
    expect(await ids('work')).toEqual([])
    expect((await pku.search.search('physics'))[0]).toMatchObject({ kind: 'topic', title: 'Physics' })
  })

  it('does not match the address inside a link', async () => {
    const a = await pku.articles.create(null, 'X')
    await pku.articles.saveText(a.id, { ...a, body: `[see](/article/${newId()})` }, a)
    expect(await pku.search.search('article')).toEqual([])
  })
})

describe('backup', () => {
  async function fill(p = pku) {
    const topic = await p.topics.create('Memory: a/b?', (await p.topics.all())[0]!.id)
    let a = await p.articles.create(topic.id, 'Working memory')
    a = await p.articles.saveText(a.id, { ...a, summary: 'Short', body: '# Hi', notes: 'n' }, a)
    await p.tags.addToArticle(a.id, 'mind')
    return { topic, a }
  }
  const everything = async (db: PkuDatabase) => ({
    topics: await db.topics.toArray(), articles: await db.articles.toArray(), revisions: await db.revisions.toArray(),
    tags: await db.tags.toArray(), taggings: await db.taggings.toArray(),
  })

  it('restores an identical copy in an empty browser, including renamed disciplines', async () => {
    await fill()
    await pku.topics.rename((await pku.topics.all())[1]!.id, 'Space')
    await pku.trash.trashTopic((await pku.topics.all())[2]!.id)
    const other = open()
    await other.db.open()
    const plan = await importBackup(await readBackup(await blobOf(pku.db)), other.db)
    expect(plan).toEqual({ added: 1, replaced: 0, kept: 0, same: 0 })
    expect(await everything(other.db)).toEqual(await everything(pku.db))
  })

  it('contains readable Markdown in topic folders', async () => {
    await fill()
    const second = await pku.articles.create(null, 'working memory')
    expect(second.topicId).toBeNull()
    const files = unzipSync(await createBackup(pku.db))
    const path = 'articles/Psychology & Neuroscience/Memory a b/Working memory.md'
    expect(Object.keys(files)).toContain(path)
    expect(Object.keys(files)).toContain('articles/Unsorted/working memory.md')
    expect(strFromU8(files[path]!)).toContain('tags: ["mind"]')
    expect(safeFileName('CON')).toBe('CON_')
    expect(safeFileName('../..')).toBe('Untitled')
  })

  it('keeps the newer article and puts the other text in the history', async () => {
    const { a } = await fill()
    const backup = await readBackup(await blobOf(pku.db))
    await pku.articles.saveText(a.id, { ...a, body: 'newer here' }, a)
    expect(await planImport(backup, pku.db)).toEqual({ added: 0, replaced: 0, kept: 1, same: 0 })
    await importBackup(backup, pku.db)
    await importBackup(backup, pku.db)
    expect((await pku.articles.get(a.id))?.body).toBe('newer here')
    expect((await pku.articles.revisions(a.id)).filter((r) => r.body === '# Hi')).toHaveLength(1)
  })

  it('refuses files that are not a healthy backup, and changes nothing', async () => {
    const enc = (o: unknown) => new TextEncoder().encode(JSON.stringify(o))
    const manifest = { app: 'pku', format: 1, appVersion: '1', exportedAt: 1 }
    const problem = async (blob: Blob) => readBackup(blob).then(() => null, (e: BackupError) => e.problem)
    expect(await problem(new Blob(['hello']))).toBe('notABackup')
    expect(await problem(new Blob([zipSync({ 'a.txt': enc('x') })]))).toBe('notABackup')
    expect(await problem(new Blob([zipSync({ 'manifest.json': enc({ ...manifest, format: 99 }), 'data.json': enc({}) })]))).toBe('tooNew')
    expect(await problem(new Blob([zipSync({ 'manifest.json': enc(manifest), 'data.json': enc({ topics: [{ id: 'x' }] }) })]))).toBe('damaged')
    expect(await pku.topics.all()).toHaveLength(15)
  })

  it('keeps everything reachable when two moves cross', async () => {
    const x = await pku.topics.create('X', null)
    const y = await pku.topics.create('Y', null)
    const inside = await pku.articles.create(x.id, 'Inside')
    const other = open()
    await importBackup(await readBackup(await blobOf(pku.db)), other.db)
    await other.topics.move(y.id, x.id)
    await pku.topics.move(x.id, y.id)
    await importBackup(await readBackup(await blobOf(other.db)), pku.db)
    const all = await pku.topics.all()
    const root = (id: string): string => {
      const t = all.find((o) => o.id === id)!
      return t.parentId === null ? t.id : root(t.parentId)
    }
    expect([x.id, y.id]).toContain(root(x.id))
    expect([x.id, y.id]).toContain(root(y.id))
    expect(await pku.articles.get(inside.id)).not.toBeNull()
  })
})

describe('text helpers', () => {
  it('folds spelling and reads links', () => {
    expect(fold("Gʻoya O'ZBEK Été")).toBe('goya ozbek ete')
    const id = newId()
    expect(linkedArticleIds(articleLinkMarkdown('a [b] c', id))).toEqual([id])
    expect(plainText(`# T\n- ${articleLinkMarkdown('One', id)} **b**`)).toBe('T One b')
  })
})

describe('settings', () => {
  it('returns defaults, keeps changes, and survives a damaged value', async () => {
    const repo = settingsRepo(pku.db)
    expect(await repo.get()).toEqual({ textSize: 'medium', reduceMotion: false, lastBackupAt: null })
    await repo.set('textSize', 'large')
    expect((await repo.get()).textSize).toBe('large')
    await pku.db.settings.put({ key: 'textSize', value: 'gigantic' })
    expect((await repo.get()).textSize).toBe('medium')
  })
})

describe('newId', () => {
  it('makes valid, unique ids that sort by time', () => {
    expect(newId(1_000)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(newId(1_000) < newId(2_000_000_000_000)).toBe(true)
    expect(new Set(Array.from({ length: 1000 }, () => newId())).size).toBe(1000)
  })
})
