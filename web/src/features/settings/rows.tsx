import type { ReactNode } from 'react'

export function Group({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section aria-label={title} id={id} className="mt-10 scroll-mt-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-3 divide-y divide-line rounded-lg bg-graphite px-5">{children}</div>
    </section>
  )
}

export function Row({ title, detail, children }: { title: string; detail?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4">
      <div className="max-w-[56ch]">
        <p>{title}</p>
        {detail && <p className="text-sm text-muted">{detail}</p>}
      </div>
      {children}
    </div>
  )
}
