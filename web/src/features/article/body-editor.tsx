import { autocompletion, type Completion, type CompletionContext, completionKeymap, startCompletion } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { markdown, markdownKeymap, markdownLanguage } from '@codemirror/lang-markdown'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { EditorSelection, EditorState } from '@codemirror/state'
import { Decoration, type DecorationSet, drawSelection, EditorView, keymap, MatchDecorator, placeholder, ViewPlugin, type ViewUpdate } from '@codemirror/view'
import { tags } from '@lezer/highlight'
import { Bold, Code, Heading2, Italic, Link2, List, ListOrdered, type LucideIcon, Quote, Sigma } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { articles } from '@/data/repos/articles'
import { articleLinkMarkdown, fold } from '@/data/text'
import { strings } from '@/strings/en'
import { attempt } from '@/ui/toast'

const t = strings.article

const theme = EditorView.theme(
  {
    '&': { backgroundColor: 'transparent', color: 'var(--color-text)' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: 'var(--font-serif)', fontSize: '1.125rem', lineHeight: '1.7' },
    '.cm-content': { padding: '0.75rem 0', minHeight: '16rem', caretColor: 'var(--color-violet)' },
    '.cm-line': { padding: '0' },
    '.cm-cursor': { borderLeftColor: 'var(--color-violet)', borderLeftWidth: '2px' },
    '.cm-placeholder': { color: 'var(--color-muted)' },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: '#3b3566' },
    '.cm-tooltip.cm-tooltip-autocomplete': {
      backgroundColor: 'var(--color-raised)', border: '1px solid var(--color-line)', borderRadius: '0.5rem', overflow: 'hidden',
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul': { fontFamily: 'var(--font-sans)', maxHeight: '16rem' },
    '.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: '0.5rem 0.75rem', color: 'var(--color-text)' },
    '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: 'var(--color-violet-deep)', color: '#fff' },
  },
  { dark: true },
)

const highlight = HighlightStyle.define([
  { tag: tags.heading, fontWeight: '650', fontSize: '1.15em' },
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: tags.link, color: 'var(--color-blue)' },
  { tag: [tags.url, tags.processingInstruction, tags.quote], color: 'var(--color-muted)' },
  { tag: tags.monospace, fontFamily: 'ui-monospace, monospace', fontSize: '0.9em' },
])

/** Hides the address in links between articles, which is a long id. The link's title stays. */
const addresses = new MatchDecorator({ regexp: /(?<=\])\(\/article\/[0-9a-f-]{36}\)/g, decoration: Decoration.replace({}) })
const hideAddresses = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = addresses.createDeco(view)
    }
    update(update: ViewUpdate) {
      this.decorations = addresses.updateDeco(update, this.decorations)
    }
  },
  {
    decorations: (plugin) => plugin.decorations,
    provide: (plugin) => EditorView.atomicRanges.of((view) => view.plugin(plugin)?.decorations ?? Decoration.none),
  },
)

/** Puts marks around each selection, or takes them off if they are there. */
function wrap(view: EditorView, mark: string) {
  view.dispatch(
    view.state.changeByRange((range) => {
      const { doc } = view.state
      const n = mark.length
      const wrapped = doc.sliceString(range.from - n, range.from) === mark && doc.sliceString(range.to, range.to + n) === mark
      if (range.from >= n && wrapped) {
        return {
          changes: [{ from: range.from - n, to: range.from }, { from: range.to, to: range.to + n }],
          range: EditorSelection.range(range.from - n, range.to - n),
        }
      }
      return {
        changes: [{ from: range.from, insert: mark }, { from: range.to, insert: mark }],
        range: EditorSelection.range(range.from + n, range.to + n),
      }
    }),
  )
  view.focus()
}

/** Starts every selected line with a mark, or takes it off if all of them have it. */
function prefix(view: EditorView, mark: (index: number) => string, pattern: RegExp) {
  const { doc, selection } = view.state
  const first = doc.lineAt(selection.main.from).number
  const last = doc.lineAt(selection.main.to).number
  const lines = Array.from({ length: last - first + 1 }, (_, i) => doc.line(first + i))
  const all = lines.every((line) => pattern.test(line.text))
  const changes = view.state.changes(
    lines.map((line, i) => ({
      from: line.from,
      to: line.from + (pattern.exec(line.text)?.[0].length ?? 0),
      insert: all ? '' : mark(i),
    })),
  )
  view.dispatch({ changes, selection: selection.map(changes, 1) })
  view.focus()
}

const formats: { label: string; icon: LucideIcon; run: (view: EditorView) => void }[] = [
  { label: t.format.heading, icon: Heading2, run: (v) => prefix(v, () => '## ', /^#{1,6} /) },
  { label: t.format.bold, icon: Bold, run: (v) => wrap(v, '**') },
  { label: t.format.italic, icon: Italic, run: (v) => wrap(v, '_') },
  { label: t.format.list, icon: List, run: (v) => prefix(v, () => '- ', /^[-*+] /) },
  { label: t.format.numbered, icon: ListOrdered, run: (v) => prefix(v, (i) => `${i + 1}. `, /^\d+\. /) },
  { label: t.format.quote, icon: Quote, run: (v) => prefix(v, () => '> ', /^> /) },
  { label: t.format.code, icon: Code, run: (v) => wrap(v, '`') },
  { label: t.format.formula, icon: Sigma, run: (v) => wrap(v, '$$') },
  {
    label: t.format.link, icon: Link2,
    run: (v) => {
      v.dispatch(v.state.replaceSelection('[['))
      v.focus()
      startCompletion(v)
    },
  },
]

function linkCompletion(articleId: string, topicId: () => string | null) {
  return async (context: CompletionContext) => {
    const match = context.matchBefore(/\[\[[^\]\n]*/)
    if (!match) return null
    const typed = match.text.slice(2).trim()
    const wanted = fold(typed)
    const all = (await articles.all()).filter((a) => a.id !== articleId && a.title)
    const insert = (view: EditorView, title: string, id: string, from: number, to: number) => {
      const text = articleLinkMarkdown(title, id)
      view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length } })
    }
    const options: Completion[] = all
      .filter((a) => fold(a.title).includes(wanted))
      .slice(0, 20)
      .map((a) => ({ label: a.title, apply: (view, _, from, to) => insert(view, a.title, a.id, from, to) }))
    if (typed && !all.some((a) => fold(a.title) === wanted)) {
      options.push({
        label: `Create “${typed}”`,
        apply: (view, _, from, to) =>
          void attempt(async () => {
            const made = await articles.create(topicId(), typed)
            insert(view, made.title, made.id, from, to)
          }),
      })
    }
    return { from: match.from, options, filter: false }
  }
}

type Props = { articleId: string; topicId: string | null; value: string; onChange: (value: string) => void; autoFocus: boolean }

export function BodyEditor({ articleId, topicId, value, onChange, autoFocus }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const latest = useRef({ value, onChange, topicId, autoFocus })
  useEffect(() => {
    latest.current = { value, onChange, topicId, autoFocus }
  })

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: latest.current.value,
        extensions: [
          history(),
          drawSelection(),
          EditorView.lineWrapping,
          EditorState.allowMultipleSelections.of(true),
          markdown({ base: markdownLanguage }),
          syntaxHighlighting(highlight),
          hideAddresses,
          autocompletion({ override: [linkCompletion(articleId, () => latest.current.topicId)], icons: false }),
          keymap.of([
            { key: 'Mod-b', run: (v) => (wrap(v, '**'), true) },
            { key: 'Mod-i', run: (v) => (wrap(v, '_'), true) },
            ...completionKeymap, ...markdownKeymap, ...historyKeymap, ...defaultKeymap,
          ]),
          placeholder(t.bodyHint),
          EditorView.contentAttributes.of({ 'aria-label': t.body, spellcheck: 'true', autocapitalize: 'sentences' }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) latest.current.onChange(update.state.doc.toString())
          }),
          theme,
        ],
      }),
    })
    view.current = editor
    if (latest.current.autoFocus) editor.focus()
    return () => editor.destroy()
  }, [articleId])

  // The text can also change from outside: another tab, or a restored version.
  useEffect(() => {
    const editor = view.current
    if (editor && value !== editor.state.doc.toString()) {
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } })
    }
  }, [value])

  return (
    <div>
      <div role="toolbar" aria-label={t.toolbar} className="sticky top-0 z-10 -mx-2 flex overflow-x-auto border-b border-line bg-ink py-1">
        {formats.map(({ label, icon: Icon, run }) => (
          <button
            key={label} type="button" title={label} aria-label={label}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => view.current && run(view.current)}
            className="grid size-10 shrink-0 place-content-center rounded-md text-muted transition-colors hover:bg-raised hover:text-text"
          >
            <Icon aria-hidden className="size-[1.125rem]" />
          </button>
        ))}
      </div>
      <div ref={host} />
    </div>
  )
}
