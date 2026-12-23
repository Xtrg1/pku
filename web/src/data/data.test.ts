import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PkuDatabase } from './db'
import { newId } from './id'
import { settingsRepo } from './repos/settings'
import { topicsRepo } from './repos/topics'
import { getSaveState } from './save-status'

let db: PkuDatabase
let name: string

beforeEach(() => {
  name = `test-${newId()}`
  db = new PkuDatabase(name)
})
afterEach(() => db.delete())

describe('first start', () => {
  it('creates the 15 disciplines in the order of the brief and marks them for sync', async () => {
    const list = await topicsRepo(db).disciplines()
    expect(list).toHaveLength(15)
    expect(list[0]?.title).toBe('Psychology & Neuroscience')
    expect(list[14]?.title).toBe('Automotive Engineering')
    expect(await db.outbox.count()).toBe(15)
  })

  it('does not bring back a deleted discipline or add copies when reopened', async () => {
    const repo = topicsRepo(db)
    const [first] = await repo.disciplines()
    await repo.save({ ...first!, deletedAt: Date.now() })
    db.close()
    db = new PkuDatabase(name)
    const list = await topicsRepo(db).disciplines()
    expect(list).toHaveLength(14)
    expect(list.some((t) => t.id === first!.id)).toBe(false)
  })
})

describe('saving a topic', () => {
  it('keeps one sync marker per record however often it is edited', async () => {
    const repo = topicsRepo(db)
    const [first] = await repo.disciplines()
    await repo.save({ ...first!, title: 'One' })
    await repo.save({ ...first!, title: 'Two' })
    expect((await db.topics.get(first!.id))?.title).toBe('Two')
    expect(await db.outbox.count()).toBe(15)
    expect(getSaveState()).toBe('saved')
  })

  it('refuses invalid data and reports the failure', async () => {
    const repo = topicsRepo(db)
    const [first] = await repo.disciplines()
    await expect(repo.save({ ...first!, title: '   ' })).rejects.toThrow()
    expect((await db.topics.get(first!.id))?.title).toBe(first!.title)
    expect(getSaveState()).toBe('failed')
  })

  it('saves nothing when the sync marker cannot be written', async () => {
    const repo = topicsRepo(db)
    const [first] = await repo.disciplines()
    db.outbox.hook('updating', () => {
      throw new Error('disk full')
    })
    await expect(repo.save({ ...first!, title: 'Changed' })).rejects.toThrow()
    expect((await db.topics.get(first!.id))?.title).toBe(first!.title)
  })
})

describe('settings', () => {
  it('returns defaults, keeps changes, and survives a damaged value', async () => {
    const repo = settingsRepo(db)
    expect(await repo.get()).toEqual({ textSize: 'medium', reduceMotion: false })
    await repo.set('textSize', 'large')
    expect((await repo.get()).textSize).toBe('large')
    await db.settings.put({ key: 'textSize', value: 'gigantic' })
    expect((await repo.get()).textSize).toBe('medium')
  })
})

describe('newId', () => {
  it('makes valid, unique ids that sort by time', () => {
    const early = newId(1_000)
    const late = newId(2_000_000_000_000)
    expect(early).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(early < late).toBe(true)
    expect(new Set(Array.from({ length: 1000 }, () => newId())).size).toBe(1000)
  })
})
