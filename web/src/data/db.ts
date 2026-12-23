import Dexie, { type EntityTable, type Table } from 'dexie'
import type { Topic } from './schemas/topic'
import { initialDisciplines } from './seed'

/** One row per record that still has to reach the cloud, so repeated edits do not pile up. */
export type OutboxEntry = { table: string; recordId: string; changedAt: number }
export type SettingRow = { key: string; value: unknown }

export class PkuDatabase extends Dexie {
  topics!: EntityTable<Topic, 'id'>
  outbox!: Table<OutboxEntry, [string, string]>
  settings!: EntityTable<SettingRow, 'key'>

  constructor(name = 'pku') {
    super(name)
    // Never edit a released version. Add version(2), version(3) and so on with an upgrade.
    this.version(1).stores({
      topics: 'id, parentId, updatedAt',
      outbox: '[table+recordId], changedAt',
      settings: 'key',
    })
    // Runs once, inside the transaction that creates the database.
    this.on('populate', () => {
      const now = Date.now()
      const disciplines = initialDisciplines(now)
      void this.topics.bulkAdd(disciplines)
      void this.outbox.bulkAdd(disciplines.map((t) => ({ table: 'topics', recordId: t.id, changedAt: now })))
    })
  }
}

export const db = new PkuDatabase()
