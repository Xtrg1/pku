import 'katex/dist/katex.min.css'
import Markdown, { type Components } from 'react-markdown'
import { Link } from 'react-router'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import { strings } from '@/strings/en'

type Props = {
  text: string
  /** Ids of linked articles that can be opened. Undefined while they are being looked up. */
  known?: Set<string>
}

/** Raw HTML in the text is shown as text and never runs. Pictures from the web become links, so reading tells no one. */
export function MarkdownView({ text, known }: Props) {
  const components: Components = {
    a({ href = '', children }) {
      const id = /^\/article\/(.+)$/.exec(href)?.[1]
      if (id && known && !known.has(id)) {
        return (
          <span title={strings.article.brokenLink} className="text-muted underline decoration-dashed underline-offset-4">
            {children}
          </span>
        )
      }
      if (href.startsWith('/') || href.startsWith('#')) return <Link to={href}>{children}</Link>
      return (
        <a href={href} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      )
    },
    // Wide blocks scroll on their own, so the keyboard has to reach them.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    pre: ({ children }) => <pre tabIndex={0}>{children}</pre>,
    table: ({ children }) => (
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      <div tabIndex={0} className="overflow-x-auto">
        <table>{children}</table>
      </div>
    ),
    input: ({ checked }) => (
      <input type="checkbox" readOnly disabled checked={!!checked} aria-label={checked ? strings.article.taskDone : strings.article.taskOpen} />
    ),
    img: ({ src, alt }) => (
      <a href={typeof src === 'string' ? src : undefined} target="_blank" rel="noopener noreferrer">
        {alt || String(src)}
      </a>
    ),
  }
  return (
    <div className="reading">
      <Markdown
        // A single $ stays a dollar sign, because prices are common in notes.
        remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: false }]]}
        rehypePlugins={[rehypeKatex]}
        components={components}
      >
        {text}
      </Markdown>
    </div>
  )
}
