import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { articles } from '@/data/repos/articles'
import { tags } from '@/data/repos/tags'
import { ArticleList } from '@/features/article/article-list'
import { strings } from '@/strings/en'
import { Button } from '@/ui/button'
import { ConfirmDialog } from '@/ui/dialog'
import { NameDialog } from '@/ui/name-dialog'
import { attempt } from '@/ui/toast'

const t = strings.tag

export function Component() {
  const { tagId = '' } = useParams()
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null)
  const data = useLiveQuery(async () => {
    const tag = await tags.get(tagId)
    return { tag, list: tag ? await articles.linkedFrom(await tags.articleIds(tagId)) : [] }
  }, [tagId])

  if (!data) return null
  const { tag, list } = data
  if (!tag) {
    return (
      <>
        <h1 className="font-serif text-3xl">{t.missing}</h1>
        <Link to="/wiki" className="mt-4 inline-block text-blue underline underline-offset-4">
          {strings.errors.goWiki}
        </Link>
      </>
    )
  }

  return (
    <div className="max-w-3xl">
      <h1 className="font-serif text-3xl break-words md:text-4xl">{t.title(tag.name)}</h1>
      <div className="mt-5 mb-6 flex gap-3">
        <Button onClick={() => setDialog('rename')}>{strings.common.rename}</Button>
        <Button onClick={() => setDialog('delete')}>{t.delete}</Button>
      </div>
      {list.length > 0 ? <ArticleList articles={list} /> : <p className="text-muted">{strings.wiki.noArticles}</p>}
      {dialog === 'rename' && (
        <NameDialog
          title={t.renameTitle} action={strings.common.save} initial={tag.name} maxLength={60} onClose={() => setDialog(null)}
          onSubmit={(name) =>
            void attempt(async () => {
              const kept = await tags.rename(tag.id, name)
              if (kept.id !== tag.id) void navigate(`/tag/${kept.id}`, { replace: true })
            })
          }
        />
      )}
      <ConfirmDialog
        open={dialog === 'delete'} title={t.delete} description={t.deleteBody} action={t.delete} onClose={() => setDialog(null)}
        onConfirm={() =>
          void attempt(async () => {
            await tags.remove(tag.id)
            void navigate('/wiki', { replace: true })
          })
        }
      />
    </div>
  )
}
