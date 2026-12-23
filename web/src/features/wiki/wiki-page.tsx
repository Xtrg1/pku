import { useLiveQuery } from 'dexie-react-hooks'
import { FilePlus, FolderPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { articles as articlesRepo } from '@/data/repos/articles'
import { topics as topicsRepo } from '@/data/repos/topics'
import { type Article, learningStatuses } from '@/data/schemas/article'
import type { Topic } from '@/data/schemas/topic'
import { ArticleList } from '@/features/article/article-list'
import { useCreateArticle } from '@/features/article/create-article'
import { strings } from '@/strings/en'
import { Button } from '@/ui/button'
import { cn } from '@/ui/cn'
import { fieldClass } from '@/ui/field'
import { NameDialog } from '@/ui/name-dialog'
import { attempt } from '@/ui/toast'
import { Breadcrumbs } from './breadcrumbs'
import { TopicActions } from './topic-actions'
import { TopicNav } from './topic-nav'
import { countArticles } from './topic-tree'

const t = strings.wiki

function Articles({ list }: { list: Article[] }) {
  const [status, setStatus] = useState('')
  const shown = status ? list.filter((a) => a.learningStatus === status) : list
  return (
    <section aria-labelledby="articles" className="mt-9">
      <div className="flex items-center justify-between gap-4">
        <h2 id="articles" className="text-lg font-semibold">
          {t.articles}
        </h2>
        {list.length > 1 && (
          <select
            aria-label={strings.article.status} value={status} onChange={(e) => setStatus(e.target.value)}
            className={cn(fieldClass, 'w-auto text-sm')}
          >
            <option value="">{t.anyStatus}</option>
            {learningStatuses.map((s) => (
              <option key={s} value={s}>
                {strings.article.statuses[s]}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="mt-2">
        {shown.length > 0 ? <ArticleList articles={shown} /> : <p className="text-muted">{list.length ? t.noMatches : t.noArticles}</p>}
      </div>
    </section>
  )
}

type TopicViewProps = { topic: Topic; topics: Topic[]; list: Article[]; /** Articles in each topic and everything below it. */ counts: Map<string, number> }

function TopicView({ topic, topics, list, counts }: TopicViewProps) {
  const create = useCreateArticle()
  const [adding, setAdding] = useState(false)
  const children = topics.filter((c) => c.parentId === topic.id)
  return (
    <>
      <Breadcrumbs topics={topics} topicId={topic.parentId} />
      <div className="flex items-start justify-between gap-4">
        <h1 className="min-w-0 font-serif text-3xl leading-tight break-words md:text-4xl">{topic.title}</h1>
        <TopicActions topic={topic} topics={topics} />
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button variant="primary" onClick={() => void create(topic.id)}>
          <FilePlus aria-hidden className="size-4" />
          {t.newArticle}
        </Button>
        <Button onClick={() => setAdding(true)}>
          <FolderPlus aria-hidden className="size-4" />
          {t.newSubtopic}
        </Button>
      </div>
      {children.length > 0 && (
        <section aria-labelledby="subtopics" className="mt-9">
          <h2 id="subtopics" className="text-lg font-semibold">
            {t.subtopics}
          </h2>
          <ul className="mt-2 -mx-3 gap-x-6 sm:columns-2">
            {children.map((child) => (
              <li key={child.id} className="break-inside-avoid">
                <Link to={`/wiki/${child.id}`} className="flex items-baseline justify-between gap-4 rounded-md px-3 py-2 transition-colors hover:bg-graphite">
                  <span className="min-w-0 font-serif text-lg break-words">{child.title}</span>
                  {counts.has(child.id) && <span className="shrink-0 text-sm text-muted">{t.count(counts.get(child.id)!)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Articles list={list} />
      {adding && (
        <NameDialog
          title={t.newSubtopic} action={t.create} maxLength={200} onClose={() => setAdding(false)}
          onSubmit={(name) => void attempt(() => topicsRepo.create(name, topic.id))}
        />
      )}
    </>
  )
}

function Overview() {
  const [adding, setAdding] = useState(false)
  const navigate = useNavigate()
  return (
    <>
      <h1 className="font-serif text-3xl md:text-4xl">{t.title}</h1>
      <p className="mt-3 text-muted">{t.intro}</p>
      <Button className="mt-5" onClick={() => setAdding(true)}>
        <FolderPlus aria-hidden className="size-4" />
        {t.newDiscipline}
      </Button>
      {adding && (
        <NameDialog
          title={t.newDiscipline} action={t.create} maxLength={200} onClose={() => setAdding(false)}
          onSubmit={(name) =>
            void attempt(async () => {
              const made = await topicsRepo.create(name, null)
              void navigate(`/wiki/${made.id}`)
            })
          }
        />
      )}
    </>
  )
}

export function Component() {
  const { topicId } = useParams()
  const data = useLiveQuery(async () => {
    const isUnsorted = topicId === 'unsorted'
    const [topics, articles] = await Promise.all([topicsRepo.all(), articlesRepo.all()])
    const counts = countArticles(topics, articles)
    const unsorted = articles.filter((a) => a.topicId === null).length
    const list = await articlesRepo.inTopic(topicId && !isUnsorted ? topicId : null)
    return { topicId, topics, counts, unsorted, list }
  }, [topicId])

  if (!data) return null
  const topic = data.topics.find((x) => x.id === data.topicId)

  let content = <Overview />
  if (topic) content = <TopicView key={topic.id} topic={topic} topics={data.topics} list={data.list} counts={data.counts} />
  else if (data.topicId === 'unsorted') {
    content = (
      <>
        <h1 className="font-serif text-3xl md:text-4xl">{strings.common.unsorted}</h1>
        <p className="mt-3 text-muted">{t.unsortedIntro}</p>
        <Articles list={data.list} />
      </>
    )
  } else if (data.topicId) {
    content = (
      <>
        <h1 className="font-serif text-3xl">{t.missing}</h1>
        <Link to="/wiki" className="mt-4 inline-block text-blue underline underline-offset-4">
          {strings.errors.goWiki}
        </Link>
      </>
    )
  }

  return (
    <div className="flex flex-col lg:grid lg:gap-12 lg:grid-cols-[17rem_minmax(0,1fr)]">
      {/* On small screens the tree is the wiki's first page. After that, breadcrumbs lead back. */}
      <div className={cn('order-last mt-8 lg:order-first lg:mt-1', topicId && 'hidden lg:block')}>
        <TopicNav topics={data.topics} activeId={topicId ?? null} unsorted={data.unsorted} />
      </div>
      <div className="min-w-0 max-w-3xl">{content}</div>
    </div>
  )
}
