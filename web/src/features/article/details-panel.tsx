import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { articles } from '@/data/repos/articles'
import { type Article, type LearningStatus, learningStatuses } from '@/data/schemas/article'
import type { Tag } from '@/data/schemas/tag'
import type { Topic } from '@/data/schemas/topic'
import { TopicOptions } from '@/features/wiki/topic-options'
import { strings } from '@/strings/en'
import { fieldClass } from '@/ui/field'
import { formatDate } from '@/ui/format-date'
import { attempt } from '@/ui/toast'
import { TagField } from './tag-field'

const t = strings.article

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm text-muted">
      {label}
      {children}
    </label>
  )
}

function LinkList({ title, list }: { title: string; list: Article[] }) {
  return (
    <div>
      <h2 className="text-sm text-muted">{title}</h2>
      {list.length === 0 ? (
        <p className="mt-1">{t.noLinks}</p>
      ) : (
        <ul className="mt-1 grid gap-1">
          {list.map((a) => (
            <li key={a.id}>
              <Link to={`/article/${a.id}`} className="inline-block py-0.5 break-words text-blue underline-offset-4 hover:underline">
                {a.title || strings.common.untitled}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type Props = { article: Article; topics: Topic[]; tags: Tag[]; allTags: Tag[]; linksOut: Article[]; linksIn: Article[] }

export function DetailsPanel({ article, topics, tags, allTags, linksOut, linksIn }: Props) {
  const set = (patch: Parameters<typeof articles.setProperties>[1]) => void attempt(() => articles.setProperties(article.id, patch))
  return (
    <aside aria-label={t.details} className="grid content-start gap-5">
      <Labelled label={t.topic}>
        <select value={article.topicId ?? ''} onChange={(e) => set({ topicId: e.target.value || null })} className={fieldClass}>
          <option value="">{strings.common.unsorted}</option>
          <TopicOptions topics={topics} />
        </select>
      </Labelled>
      <Labelled label={t.status}>
        <select
          value={article.learningStatus} onChange={(e) => set({ learningStatus: e.target.value as LearningStatus })}
          className={fieldClass}
        >
          {learningStatuses.map((s) => (
            <option key={s} value={s}>
              {t.statuses[s]}
            </option>
          ))}
        </select>
      </Labelled>
      <Labelled label={t.difficulty}>
        <select value={article.difficulty ?? ''} onChange={(e) => set({ difficulty: Number(e.target.value) || null })} className={fieldClass}>
          <option value="">{t.notSet}</option>
          {t.difficulties.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </select>
      </Labelled>
      <div>
        <h2 className="mb-1.5 text-sm text-muted">{t.tags}</h2>
        <TagField articleId={article.id} tags={tags} all={allTags} />
      </div>
      <LinkList title={t.linksOut} list={linksOut} />
      <LinkList title={t.linksIn} list={linksIn} />
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted">{t.created}</dt>
        <dd>{formatDate(article.createdAt)}</dd>
        <dt className="text-muted">{t.modified}</dt>
        <dd>{formatDate(article.updatedAt)}</dd>
      </dl>
    </aside>
  )
}
