import { useNavigate } from 'react-router'
import { protectStorage } from '@/data/device'
import { articles } from '@/data/repos/articles'
import { attempt } from '@/ui/toast'

/** Creates an empty article and opens it for writing. */
export function useCreateArticle() {
  const navigate = useNavigate()
  return async (topicId: string | null) => {
    const article = await attempt(() => articles.create(topicId))
    if (!article) return
    // Real knowledge is about to be written, so ask the browser to keep it.
    void protectStorage().catch(() => false)
    void navigate(`/article/${article.id}`, { state: { write: true } })
  }
}
