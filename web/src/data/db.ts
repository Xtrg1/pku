import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Article, Revision } from './schemas/article'
import type { Tag, Tagging } from './schemas/tag'
import type { Topic } from './schemas/topic'
import { initialDisciplines } from './seed'

/** Tables whose records will reach the cloud and are part of a backup. */
export const syncedTables = ['topics', 'articles', 'revisions', 'tags', 'taggings'] as const
export type SyncedTable = (typeof syncedTables)[number]

/** One row per record that still has to reach the cloud, so repeated edits do not pile up. */
export type OutboxEntry = { table: SyncedTable; recordId: string; op: 'put' | 'delete'; changedAt: number }
export type SettingRow = { key: string; value: unknown }
export type RecentRow = { articleId: string; openedAt: number }

export class PkuDatabase extends Dexie {
  topics!: EntityTable<Topic, 'id'>
  articles!: EntityTable<Article, 'id'>
  revisions!: EntityTable<Revision, 'id'>
  tags!: EntityTable<Tag, 'id'>
  taggings!: EntityTable<Tagging, 'id'>
  outbox!: Table<OutboxEntry, [string, string]>
  settings!: EntityTable<SettingRow, 'key'>
  recents!: EntityTable<RecentRow, 'articleId'>

  constructor(name = 'pku') {
    super(name)
    // Never edit a released version. Add the next one with an upgrade.
    this.version(1).stores({
      topics: 'id, parentId, updatedAt',
      outbox: '[table+recordId], changedAt',
      settings: 'key',
    })
    this.version(2)
      .stores({
        articles: 'id, topicId, updatedAt, *linkIds',
        revisions: 'id, articleId, [articleId+createdAt]',
        tags: 'id',
        taggings: 'id, tagId, targetId',
        recents: 'articleId, openedAt',
      })
      .upgrade(async (tx) => {
        await tx.table('topics').toCollection().modify((topic: Topic) => {
          topic.favorite = false
          if (topic.createdAt === topic.updatedAt) topic.createdAt = topic.updatedAt = 0
        })
        await tx.table('outbox').toCollection().modify((entry: OutboxEntry) => {
          entry.op = 'put'
        })
      })
    // Runs once, inside the transaction that creates the database.
    this.on('populate', () => {
      const disciplines = initialDisciplines()
      void this.topics.bulkAdd(disciplines)
      void this.outbox.bulkAdd(
        disciplines.map((t) => ({ table: 'topics', recordId: t.id, op: 'put', changedAt: 0 })),
      )
    })
  }

  /** Must run in the same transaction as the write it describes. */
  mark(table: SyncedTable, ids: string[], op: OutboxEntry['op'] = 'put') {
    const changedAt = Date.now()
    return this.outbox.bulkPut(ids.map((recordId) => ({ table, recordId, op, changedAt })))
  }

  /** Runs a write that touches knowledge: all of it is saved or none of it is. */
  write<T>(work: () => Promise<T>): Promise<T> {
    return this.transaction(
      'rw',
      [this.topics, this.articles, this.revisions, this.tags, this.taggings, this.outbox, this.recents],
      work,
    )
  }
}

export const db = new PkuDatabase()

/** Later than now and later than the previous version, so that newer always means newer. */
export const nextTime = (previous = 0) => Math.max(Date.now(), previous + 1)
