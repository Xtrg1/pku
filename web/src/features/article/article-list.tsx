import { Star } from 'lucide-react'
import { Link } from 'react-router'
import type { Article } from '@/data/schemas/article'
import { strings } from '@/strings/en'

export function ArticleList({ articles }: { articles: Article[] }) {
  return (
    <ul className="-mx-3">
      {articles.map((article) => (
        <li key={article.id}>
          <Link to={`/article/${article.id}`} className="block rounded-md px-3 py-2.5 transition-colors hover:bg-graphite">
            <span className="flex items-baseline justify-between gap-4">
              <span className="min-w-0 font-serif text-lg leading-snug break-words">
                {article.title || strings.common.untitled}
                {article.favorite && <Star aria-label={strings.home.favorites} className="ml-2 inline size-3.5 fill-current text-muted" />}
              </span>
              <span className="shrink-0 text-sm text-muted">{strings.article.statuses[article.learningStatus]}</span>
            </span>
            {article.summary && <span className="mt-0.5 line-clamp-2 text-sm text-muted">{article.summary}</span>}
          </Link>
        </li>
      ))}
    </ul>
  )
}
