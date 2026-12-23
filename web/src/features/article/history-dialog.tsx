import { useLiveQuery } from 'dexie-react-hooks'
import { diffLines, diffWordsWithSpace } from 'diff'
import { useMemo, useState } from 'react'
import { articles } from '@/data/repos/articles'
import type { Article, ArticleText } from '@/data/schemas/article'
import { strings } from '@/strings/en'
import { Button } from '@/ui/button'
import { cn } from '@/ui/cn'
import { Dialog } from '@/ui/dialog'
import { formatDate } from '@/ui/format-date'
import { attempt, showToast } from '@/ui/toast'

const t = strings.history
const fields = [
  ['title', strings.article.title], ['summary', strings.article.summary], ['body', strings.article.body], ['notes', strings.article.notes],
] as const

/** Word by word for normal texts, line by line for very long ones, which would take too long otherwise. */
const compare = (a: string, b: string) => (a.length + b.length > 60_000 ? diffLines(a, b) : diffWordsWithSpace(a, b))

function Changes({ from, to }: { from: ArticleText; to: ArticleText }) {
  const changed = useMemo(
    () => fields.filter(([f]) => from[f] !== to[f]).map(([f, label]) => ({ label, parts: compare(from[f], to[f]) })),
    [from, to],
  )
  if (changed.length === 0) return <p className="text-muted">{t.same}</p>
  return changed.map(({ label, parts }) => (
    <section key={label} className="mb-5">
      <h4 className="text-sm text-muted">{label}</h4>
      <p className="mt-1 font-serif leading-relaxed break-words whitespace-pre-wrap">
        {parts.map((part, i) =>
          part.added ? (
            <ins key={i} aria-label={t.added} className="bg-[#1d4030] no-underline">{part.value}</ins>
          ) : part.removed ? (
            <del key={i} aria-label={t.removed} className="bg-[#532a28]">{part.value}</del>
          ) : (
            <span key={i}>{part.value}</span>
          ),
        )}
      </p>
    </section>
  ))
}

type Props = { article: Article; onClose: () => void; onRestored: (article: Article) => void; beforeUse: () => Promise<void> }

export function HistoryDialog({ article, onClose, onRestored, beforeUse }: Props) {
  const list = useLiveQuery(() => articles.revisions(article.id), [article.id])
  const [chosen, setChosen] = useState<string | null>(null)
  const revision = list?.find((r) => r.id === chosen) ?? list?.[0]

  const saveNow = () =>
    attempt(async () => {
      await beforeUse()
      showToast((await articles.saveVersion(article.id)) ? t.saved : t.nothingNew)
    })
  const restore = (id: string) =>
    attempt(async () => {
      await beforeUse()
      onRestored(await articles.restoreRevision(id))
      showToast(t.restored)
      onClose()
    })

  return (
    <Dialog open wide title={t.title} onClose={onClose}>
      <div className="p-1">
        <Button onClick={() => void saveNow()}>{t.saveNow}</Button>
        {list && !revision && <p className="mt-5 text-muted">{t.empty}</p>}
        {list && revision && (
          <div className="mt-5 grid gap-6 md:grid-cols-[15rem_minmax(0,1fr)]">
            <ul className="max-h-48 overflow-y-auto md:max-h-[55vh]">
              {list.map((r) => (
                <li key={r.id}>
                  <button
                    type="button" aria-pressed={r.id === revision.id} onClick={() => setChosen(r.id)}
                    className={cn('block w-full rounded-md px-3 py-2 text-left hover:bg-raised', r.id === revision.id && 'bg-raised')}
                  >
                    <span className="block">{formatDate(r.versionAt)}</span>
                    <span className="block text-sm text-muted">{t.reasons[r.reason]}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="min-w-0">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-medium">{t.changes}</h3>
                <Button variant="primary" onClick={() => void restore(revision.id)}>
                  {t.restore}
                </Button>
              </div>
              <Changes from={revision} to={article} />
            </div>
          </div>
        )}
      </div>
    </Dialog>
  )
}
