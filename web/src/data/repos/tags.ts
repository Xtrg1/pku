import { db as defaultDb, nextTime, type PkuDatabase } from '../db'
import { newId } from '../id'
import { trackSave } from '../save-status'
import { type Tag, tagSchema, type Tagging, taggingSchema } from '../schemas/tag'
import { fold } from '../text'

export function tagsRepo(db: PkuDatabase = defaultDb) {
  const byName = (a: Tag, b: Tag) => a.name.localeCompare(b.name)
  const fresh = () => ({ id: newId(), createdAt: Date.now(), updatedAt: Date.now(), deletedAt: null, rev: 0 })

  async function attach(tagId: string, targetId: string) {
    const links = await db.taggings.where('targetId').equals(targetId).toArray()
    if (links.some((l) => l.tagId === tagId)) return
    const tagging: Tagging = taggingSchema.parse({ ...fresh(), tagId, targetType: 'article', targetId })
    await db.taggings.add(tagging)
    await db.mark('taggings', [tagging.id])
  }

  async function detach(links: Tagging[]) {
    const ids = links.map((l) => l.id)
    await db.taggings.bulkDelete(ids)
    await db.mark('taggings', ids, 'delete')
  }

  const findByName = async (name: string) => {
    const key = fold(name.trim())
    return (await db.tags.toArray()).find((t) => fold(t.name) === key)
  }

  return {
    async all(): Promise<Tag[]> {
      return (await db.tags.toArray()).sort(byName)
    },
    async get(id: string): Promise<Tag | null> {
      return (await db.tags.get(id)) ?? null
    },
    async ofArticle(articleId: string): Promise<Tag[]> {
      const links = await db.taggings.where('targetId').equals(articleId).toArray()
      return (await db.tags.bulkGet(links.map((l) => l.tagId))).filter((t): t is Tag => !!t).sort(byName)
    },
    async articleIds(tagId: string): Promise<string[]> {
      return (await db.taggings.where('tagId').equals(tagId).toArray()).map((l) => l.targetId)
    },
    /** Reuses a tag that differs only in case, accents or apostrophes. */
    addToArticle(articleId: string, name: string): Promise<void> {
      return trackSave(() =>
        db.write(async () => {
          let tag = await findByName(name)
          if (!tag) {
            tag = tagSchema.parse({ ...fresh(), name })
            await db.tags.add(tag)
            await db.mark('tags', [tag.id])
          }
          await attach(tag.id, articleId)
        }),
      )
    },
    removeFromArticle(articleId: string, tagId: string): Promise<void> {
      return trackSave(() =>
        db.write(async () => {
          await detach((await db.taggings.where('targetId').equals(articleId).toArray()).filter((l) => l.tagId === tagId))
        }),
      )
    },
    /** Renaming to a name that exists joins the two tags. Returns the tag that remains. */
    rename(id: string, name: string): Promise<Tag> {
      return trackSave(() =>
        db.write(async () => {
          const tag = await db.tags.get(id)
          if (!tag) throw new Error('This tag no longer exists')
          const same = await findByName(name)
          if (same && same.id !== id) {
            const links = await db.taggings.where('tagId').equals(id).toArray()
            for (const link of links) await attach(same.id, link.targetId)
            await detach(links)
            await db.tags.delete(id)
            await db.mark('tags', [id], 'delete')
            return same
          }
          const renamed = tagSchema.parse({ ...tag, name, updatedAt: nextTime(tag.updatedAt) })
          await db.tags.put(renamed)
          await db.mark('tags', [id])
          return renamed
        }),
      )
    },
    /** Takes the tag off every article. The articles stay. */
    remove(id: string): Promise<void> {
      return trackSave(() =>
        db.write(async () => {
          await detach(await db.taggings.where('tagId').equals(id).toArray())
          await db.tags.delete(id)
          await db.mark('tags', [id], 'delete')
        }),
      )
    },
  }
}

export const tags = tagsRepo()
