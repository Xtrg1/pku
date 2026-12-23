import { ArticleConflictError, sameText } from './repos/articles'
import { type Article, type ArticleText, textFields } from './schemas/article'

export type DraftState = {
  text: ArticleText
  /** The text stored by another tab, when it clashes with what was typed here. */
  conflict: Article | null
}
type Save = (edited: ArticleText, base: ArticleText) => Promise<Article>

const pick = (a: ArticleText): ArticleText => ({ title: a.title, summary: a.summary, body: a.body, notes: a.notes })

/**
 * Holds what is being typed and saves it shortly after each pause.
 * Text is only ever written over the exact text it was based on.
 */
export class ArticleDraft {
  private state: DraftState
  private base: ArticleText
  private baseTime: number
  private timer: ReturnType<typeof setTimeout> | undefined
  private running: Promise<void> | null = null
  private listeners = new Set<() => void>()

  constructor(article: Article, private readonly save: Save, private readonly delay = 500) {
    this.base = pick(article)
    this.baseTime = article.updatedAt
    this.state = { text: this.base, conflict: null }
  }

  getState = () => this.state
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** True while something typed here is not stored yet. */
  isDirty = () => !sameText(this.state.text, this.base)

  private update(next: Partial<DraftState>) {
    this.state = { ...this.state, ...next }
    for (const listener of this.listeners) listener()
  }

  edit(patch: Partial<ArticleText>) {
    this.update({ text: { ...this.state.text, ...patch } })
    clearTimeout(this.timer)
    if (!this.state.conflict) this.timer = setTimeout(() => void this.flush().catch(() => {}), this.delay)
  }

  /** Takes in a version stored elsewhere. Fields being edited here are left alone. */
  receive(article: Article) {
    if (article.updatedAt <= this.baseTime || this.running) return
    const stored = pick(article)
    const text = { ...this.state.text }
    const base = { ...this.base }
    for (const field of textFields) {
      if (text[field] !== base[field]) continue
      text[field] = base[field] = stored[field]
    }
    this.base = base
    this.baseTime = article.updatedAt
    if (!sameText(text, this.state.text)) this.update({ text })
  }

  /** Saves now. Resolves when everything typed so far is stored. */
  async flush(): Promise<void> {
    clearTimeout(this.timer)
    while (this.running) await this.running
    if (this.state.conflict || sameText(this.state.text, this.base)) return
    const sent = this.state.text
    this.running = this.save(sent, this.base).then(
      (article) => this.stored(article, sent),
      (error: unknown) => {
        if (!(error instanceof ArticleConflictError)) throw error
        this.update({ conflict: error.current })
      },
    )
    try {
      await this.running
    } finally {
      this.running = null
    }
    if (!sameText(this.state.text, this.base)) await this.flush()
  }

  private stored(article: Article, sent: ArticleText) {
    const text = { ...this.state.text }
    for (const field of textFields) if (text[field] === sent[field]) text[field] = article[field]
    this.base = pick(article)
    this.baseTime = article.updatedAt
    if (!sameText(text, this.state.text)) this.update({ text })
  }

  /** Continues from `article` as the stored version, after a conflict or a restore. */
  reset(article: Article) {
    clearTimeout(this.timer)
    this.base = pick(article)
    this.baseTime = article.updatedAt
    this.update({ text: this.base, conflict: null })
  }
}
