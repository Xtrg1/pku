import { ChevronRight } from 'lucide-react'
import { Fragment } from 'react'
import { Link } from 'react-router'
import type { Topic } from '@/data/schemas/topic'
import { strings } from '@/strings/en'
import { pathTo } from './topic-tree'

export function Breadcrumbs({ topics, topicId }: { topics: Topic[]; topicId: string | null }) {
  return (
    <nav aria-label="Breadcrumbs" className="mb-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted">
      <Link to="/wiki" className="py-1 hover:text-text">
        {strings.wiki.title}
      </Link>
      {pathTo(topics, topicId).map((topic) => (
        <Fragment key={topic.id}>
          <ChevronRight aria-hidden className="size-3.5" />
          <Link to={`/wiki/${topic.id}`} className="py-1 break-words hover:text-text">
            {topic.title}
          </Link>
        </Fragment>
      ))}
    </nav>
  )
}
