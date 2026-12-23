import { useLiveQuery } from 'dexie-react-hooks'
import { History, Star, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ArticleDraft } from '@/data/article-draft'
import { articles } from '@/data/repos/articles'
import { tags } from '@/data/repos/tags'
import { topics } from '@/data/repos/topics'
import { trash } from '@/data/repos/trash'
import type { Article } from '@/data/schemas/article'
import { linkedArticleIds } from '@/data/text'
import { Breadcrumbs } from '@/features/wiki/breadcrumbs'
import { strings } from '@/strings/en'
import { Button } from '@/ui/button'
import { Choice } from '@/ui/choice'
import { cn } from '@/ui/cn'
import { attempt, showToast } from '@/ui/toast'
import { BodyEditor } from './body-editor'
import { DetailsPanel } from './details-panel'
import { HistoryDialog } from './history-dialog'
import { MarkdownView } from './markdown'

const t = strings.article
const modes = [{ value: 'write', label: t.write }, { value: 'read', label: t.read }] as const
const growing = 'block w-full resize-none bg-transparent outline-none [field-sizing:content] placeholder:text-muted'

/** Keeps the draft in step with what is stored, and makes sure nothing typed is left behind. */
function useDraft(article: Article) {
  const [draft] = useState(() => new ArticleDraft(article, (edited, base) => articles.saveText(article.id, edited, base)))
  const state = useSyncExternalStore(draft.subscribe, draft.getState)

  useEffect(() => draft.receive(article), [draft, article])

  useEffect(() => {
    const save = () => void draft.flush().catch(() => {})
    const onHide = () => document.visibilityState === 'hidden' && save()
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!draft.isDirty()) return
      save()
      event.preventDefault()
    }
    document.addEventListener('visibilitychange', onHide)
    addEventListener('beforeunload', onUnload)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      removeEventListener('beforeunload', onUnload)
      const { conflict, text } = draft.getState()
      if (conflict) void articles.keepCopy(article.id, text).catch(() => {})
      else save()
    }
  }, [draft, article.id])

  return { draft, ...state }
}

function Conflict({ draft, article, other }: { draft: ArticleDraft; article: Article; other: Article }) {
  const keepMine = () => attempt(async () => draft.reset(await articles.overwriteText(article.id, draft.getState().text)))
  const takeOther = () =>
    attempt(async () => {
      await articles.keepCopy(article.id, draft.getState().text)
      draft.reset((await articles.get(article.id)) ?? other)
    })
  return (
    <div role="alert" className="mb-6 rounded-lg border border-danger bg-graphite p-5">
      <p className="font-medium">{t.conflictTitle}</p>
      <p className="mt-1 text-sm text-muted">{t.conflictBody}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button onClick={() => void keepMine()}>{t.keepMine}</Button>
        <Button onClick={() => void takeOther()}>{t.useOther}</Button>
      </div>
    </div>
  )
}

function ArticleScreen({ article, startWriting }: { article: Article; startWriting: boolean }) {
  const { draft, text, conflict } = useDraft(article)
  const [mode, setMode] = useState<'write' | 'read'>(startWriting || !article.body ? 'write' : 'read')
  const [showHistory, setShowHistory] = useState(false)
  const navigate = useNavigate()
  const title = text.title || strings.common.untitled

  const linkIds = linkedArticleIds(`${text.body}\n${text.notes}`).join()
  const around = useLiveQuery(async () => {
    const [allTopics, allTags, ownTags, linksIn] = await Promise.all([
      topics.all(), tags.all(), tags.ofArticle(article.id), articles.linksTo(article.id),
    ])
    return { topics: allTopics, allTags, tags: ownTags, linksIn }
  }, [article.id])
  const linksOut = useLiveQuery(() => articles.linkedFrom(linkIds ? linkIds.split(',') : []), [linkIds])
  const known = useMemo(() => linksOut && new Set(linksOut.map((a) => a.id)), [linksOut])

  useEffect(() => {
    document.title = `${title} | PKU`
  }, [title])
  useEffect(() => {
    void articles.markOpened(article.id).catch(() => {})
  }, [article.id])

  const remove = () =>
    attempt(async () => {
      await draft.flush()
      await trash.trashArticle(article.id)
      void navigate(article.topicId ? `/wiki/${article.topicId}` : '/wiki', { replace: true })
      showToast(strings.wiki.trashed(title), {
        label: strings.common.undo,
        run: () => void attempt(() => trash.restore({ kind: 'article', id: article.id })),
      })
    })

  return (
    <div className="gap-14 xl:grid xl:grid-cols-[minmax(0,46rem)_17rem]">
      <article className="min-w-0">
        {around && <Breadcrumbs topics={around.topics} topicId={article.topicId} />}
        {conflict && <Conflict draft={draft} article={article} other={conflict} />}
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <Choice label={t.mode} value={mode} options={modes} onChange={setMode} />
          <span className="flex-1" />
          <Button
            variant="quiet" size="icon" aria-pressed={article.favorite}
            aria-label={article.favorite ? strings.wiki.removeFavorite : strings.wiki.addFavorite}
            onClick={() => void attempt(() => articles.setProperties(article.id, { favorite: !article.favorite }))}
          >
            <Star aria-hidden className={cn('size-5', article.favorite && 'fill-violet text-violet')} />
          </Button>
          <Button variant="quiet" size="icon" aria-label={t.history} onClick={() => setShowHistory(true)}>
            <History aria-hidden className="size-5" />
          </Button>
          <Button variant="quiet" size="icon" aria-label={t.delete} onClick={() => void remove()}>
            <Trash2 aria-hidden className="size-5" />
          </Button>
        </div>

        {mode === 'write' ? (
          <>
            <h1 className="sr-only">{title}</h1>
            <textarea
              aria-label={t.title} placeholder={t.title} rows={1} maxLength={300} value={text.title}
              // oxlint-disable-next-line jsx-a11y/no-autofocus -- a new article opens ready for its title
              autoFocus={!article.title}
              onChange={(e) => draft.edit({ title: e.target.value.replace(/\n/g, ' ') })}
              className={cn(growing, 'font-serif text-3xl leading-tight md:text-4xl')}
            />
            <textarea
              aria-label={t.summary} placeholder={t.summaryHint} rows={2} maxLength={5000} value={text.summary}
              onChange={(e) => draft.edit({ summary: e.target.value })} className={cn(growing, 'mt-3 mb-5 text-lg text-muted')}
            />
            <BodyEditor
              articleId={article.id} topicId={article.topicId} value={text.body}
              onChange={(body) => body !== draft.getState().text.body && draft.edit({ body })} autoFocus={false}
            />
            <section aria-labelledby="notes" className="mt-8 rounded-lg bg-graphite p-5">
              <h2 id="notes" className="font-semibold">
                {t.notes}
              </h2>
              <textarea
                aria-labelledby="notes" placeholder={t.notesHint} rows={3} value={text.notes}
                onChange={(e) => draft.edit({ notes: e.target.value })} className={cn(growing, 'mt-2')}
              />
            </section>
          </>
        ) : (
          <>
            <h1 className="font-serif text-3xl leading-tight break-words md:text-4xl">{title}</h1>
            {text.summary && <p className="mt-3 text-lg whitespace-pre-line text-muted">{text.summary}</p>}
            <div className="mt-8">
              {text.body ? <MarkdownView text={text.body} known={known} /> : <p className="text-muted">{t.empty}</p>}
            </div>
            {text.notes && (
              <section aria-labelledby="notes" className="mt-10 rounded-lg bg-graphite p-5">
                <h2 id="notes" className="mb-2 font-semibold">
                  {t.notes}
                </h2>
                <MarkdownView text={text.notes} known={known} />
              </section>
            )}
          </>
        )}
      </article>
      <div className="mt-12 max-w-[46rem] xl:mt-10">
        {around && linksOut && (
          <DetailsPanel
            article={article} topics={around.topics} tags={around.tags} allTags={around.allTags}
            linksOut={linksOut} linksIn={around.linksIn}
          />
        )}
      </div>
      {showHistory && (
        <HistoryDialog
          article={article} onClose={() => setShowHistory(false)} onRestored={(restored) => draft.reset(restored)}
          beforeUse={() => draft.flush()}
        />
      )}
    </div>
  )
}

export function Component() {
  const { id = '' } = useParams()
  const location = useLocation()
  const found = useLiveQuery(async () => ({ id, article: await articles.get(id) }), [id])
  if (!found || found.id !== id) return null
  if (!found.article) {
    return (
      <>
        <h1 className="font-serif text-3xl">{t.missing}</h1>
        <Link to="/wiki" className="mt-4 inline-block text-blue underline underline-offset-4">
          {strings.errors.goWiki}
        </Link>
      </>
    )
  }
  return <ArticleScreen key={id} article={found.article} startWriting={!!(location.state as { write?: boolean } | null)?.write} />
}
