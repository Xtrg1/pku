import { strToU8, type Zippable, zip } from 'fflate'
import { db as defaultDb, type PkuDatabase } from '../db'
import type { Topic } from '../schemas/topic'
import { BACKUP_FORMAT, type BackupData } from './format'

/** A name that Windows, macOS and Linux all accept. */
export function safeFileName(name: string): string {
  const clean = name
    // oxlint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, '')
  if (!clean) return 'Untitled'
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(clean) ? `${clean}_` : clean
}

function readableCopies(data: BackupData): Record<string, string> {
  const topics = new Map(data.topics.map((t) => [t.id, t]))
  const tagNames = new Map(data.tags.map((t) => [t.id, t.name]))
  const files: Record<string, string> = {}
  const used = new Set<string>()
  for (const article of data.articles) {
    if (article.deletedAt !== null) continue
    const folders: string[] = []
    for (let t: Topic | undefined = topics.get(article.topicId ?? ''); t; t = topics.get(t.parentId ?? '')) {
      folders.unshift(safeFileName(t.title))
    }
    const base = ['articles', ...(folders.length ? folders : ['Unsorted']), safeFileName(article.title)].join('/')
    let path = base
    for (let n = 2; used.has(path.toLowerCase()); n++) path = `${base} (${n})`
    used.add(path.toLowerCase())
    const tags = data.taggings.filter((l) => l.targetId === article.id).map((l) => tagNames.get(l.tagId))
    files[`${path}.md`] = [
      '---',
      `title: ${JSON.stringify(article.title)}`,
      `status: ${article.learningStatus}`,
      ...(article.difficulty ? [`difficulty: ${article.difficulty}`] : []),
      `tags: ${JSON.stringify(tags)}`,
      `created: ${new Date(article.createdAt).toISOString()}`,
      `modified: ${new Date(article.updatedAt).toISOString()}`,
      '---',
      '',
      ...(article.summary ? [`> ${article.summary.replace(/\n/g, '\n> ')}`, ''] : []),
      article.body,
      ...(article.notes ? ['', '## Personal notes', '', article.notes] : []),
      '',
    ].join('\n')
  }
  return files
}

/** `data.json` restores everything exactly. The Markdown files are for reading without PKU. */
export async function createBackup(db: PkuDatabase = defaultDb): Promise<Uint8Array<ArrayBuffer>> {
  const data: BackupData = await db.transaction('r', [db.topics, db.articles, db.revisions, db.tags, db.taggings], async () => ({
    topics: await db.topics.toArray(),
    articles: await db.articles.toArray(),
    revisions: await db.revisions.toArray(),
    tags: await db.tags.toArray(),
    taggings: await db.taggings.toArray(),
  }))
  const files: Zippable = {
    'manifest.json': strToU8(
      JSON.stringify({ app: 'pku', format: BACKUP_FORMAT, appVersion: __APP_VERSION__, exportedAt: Date.now() }),
    ),
    'data.json': strToU8(JSON.stringify(data)),
  }
  for (const [path, text] of Object.entries(readableCopies(data))) files[path] = strToU8(text)
  return new Promise((resolve, reject) => {
    zip(files, { level: 6 }, (error, bytes) => (error ? reject(error) : resolve(bytes as Uint8Array<ArrayBuffer>)))
  })
}
