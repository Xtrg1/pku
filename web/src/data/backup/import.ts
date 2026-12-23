import { strFromU8, unzip } from 'fflate'
import type { EntityTable } from 'dexie'
import { db as defaultDb, type PkuDatabase, type SyncedTable, syncedTables } from '../db'
import { newId } from '../id'
import { repairTree } from '../repair'
import { sameText } from '../repos/articles'
import { trackSave } from '../save-status'
import type { Article, Revision } from '../schemas/article'
import { linkedArticleIds } from '../text'
import { BACKUP_FORMAT, type Backup, type BackupData, backupDataSchema, manifestSchema } from './format'

const MAX_ZIP = 200 * 1024 * 1024
const MAX_DATA = 500 * 1024 * 1024

export type BackupProblem = 'tooLarge' | 'notABackup' | 'damaged' | 'tooNew'
export class BackupError extends Error {
  constructor(readonly problem: BackupProblem) {
    super(problem)
  }
}

/** Checks everything before anything is written. */
export async function readBackup(file: Blob): Promise<Backup> {
  if (file.size > MAX_ZIP) throw new BackupError('tooLarge')
  const bytes = new Uint8Array(await file.arrayBuffer())
  let oversized = false
  const files = await new Promise<Record<string, Uint8Array>>((resolve, reject) => {
    unzip(
      bytes,
      {
        // Only these two are unpacked, and only if they claim a sane size.
        filter: ({ name, originalSize }) => {
          if (name !== 'manifest.json' && name !== 'data.json') return false
          if (originalSize > MAX_DATA) oversized = true
          return originalSize <= MAX_DATA
        },
      },
      (error, result) => (error ? reject(new BackupError('notABackup')) : resolve(result)),
    )
  })
  if (oversized) throw new BackupError('tooLarge')
  if (!files['manifest.json'] || !files['data.json']) throw new BackupError('notABackup')

  let manifest: Backup['manifest']
  try {
    manifest = manifestSchema.parse(JSON.parse(strFromU8(files['manifest.json'])))
  } catch {
    throw new BackupError('notABackup')
  }
  if (manifest.format > BACKUP_FORMAT) throw new BackupError('tooNew')
  try {
    const data = backupDataSchema.parse(JSON.parse(strFromU8(files['data.json'])))
    return { manifest, data }
  } catch {
    throw new BackupError('damaged')
  }
}

export type ImportPlan = { added: number; replaced: number; kept: number; same: number }

type Merge = { puts: Record<SyncedTable, BackupData[SyncedTable]>; plan: ImportPlan; losers: Article[] }

/** For each record the newer version wins. An article text that loses goes to the history. */
async function merge(db: PkuDatabase, data: BackupData): Promise<Merge> {
  const plan: ImportPlan = { added: 0, replaced: 0, kept: 0, same: 0 }
  const losers: Article[] = []
  const puts = { topics: [], articles: [], revisions: [], tags: [], taggings: [] } as Merge['puts']
  for (const name of syncedTables) {
    const incoming = data[name]
    const current = await (db[name] as unknown as EntityTable<{ id: string; updatedAt: number }, 'id'>).bulkGet(incoming.map((r) => r.id))
    for (const [i, record] of incoming.entries()) {
      const mine = current[i]
      const counts = name === 'articles'
      if (!mine) {
        ;(puts[name] as unknown[]).push(record)
        if (counts) plan.added++
        continue
      }
      const newer = record.updatedAt > mine.updatedAt
      if (newer) (puts[name] as unknown[]).push(record)
      if (!counts) continue
      if (record.updatedAt === mine.updatedAt) plan.same++
      else if (newer) plan.replaced++
      else plan.kept++
      const [winner, loser] = (newer ? [record, mine] : [mine, record]) as [Article, Article]
      if (!sameText(winner, loser)) losers.push(loser)
    }
  }
  return { puts, plan, losers }
}

export const planImport = async (backup: Backup, db: PkuDatabase = defaultDb): Promise<ImportPlan> =>
  (await merge(db, backup.data)).plan

/** Adds the backup to what is here. Nothing on this device is deleted. */
export function importBackup(backup: Backup, db: PkuDatabase = defaultDb): Promise<ImportPlan> {
  return trackSave(() =>
    db.write(async () => {
      const { puts, plan, losers } = await merge(db, backup.data)
      // Never trust derived data from a file.
      puts.articles = (puts.articles as Article[]).map((a) => ({
        ...a, linkIds: linkedArticleIds(a.body).filter((id) => id !== a.id),
      }))
      for (const name of syncedTables) {
        const records = puts[name]
        await (db[name] as unknown as EntityTable<{ id: string }, 'id'>).bulkPut(records)
        await db.mark(name, records.map((r) => r.id))
      }
      const known = await db.revisions.where('articleId').anyOf(losers.map((a) => a.id)).toArray()
      const copies = losers
        .filter((a) => !known.some((r) => r.articleId === a.id && sameText(r, a)))
        .map((a): Revision => {
          const now = Date.now()
          return {
            id: newId(), articleId: a.id, title: a.title, summary: a.summary, body: a.body, notes: a.notes,
            reason: 'import', versionAt: a.updatedAt, createdAt: now, updatedAt: now, deletedAt: null, rev: 0,
          }
        })
      await db.revisions.bulkAdd(copies)
      await db.mark('revisions', copies.map((r) => r.id))
      await repairTree(db)
      return plan
    }),
  )
}
