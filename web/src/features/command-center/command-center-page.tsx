import { useLiveQuery } from 'dexie-react-hooks'
import { topics } from '@/data/repos/topics'
import { strings } from '@/strings/en'

export function CommandCenterPage() {
  const disciplines = useLiveQuery(() => topics.disciplines())

  return (
    <>
      <h1 className="font-serif text-3xl md:text-4xl">{strings.home.title}</h1>
      <section aria-labelledby="disciplines" className="mt-10">
        <h2 id="disciplines" className="text-lg font-semibold">
          {strings.home.disciplines}
        </h2>
        {disciplines && disciplines.length === 0 && <p className="mt-3 text-muted">{strings.home.empty}</p>}
        {disciplines && disciplines.length > 0 && (
          <>
            <p className="mt-1 max-w-[62ch] text-muted">{strings.home.note}</p>
            <ul className="mt-6 gap-x-12 sm:columns-2">
              {disciplines.map((topic) => (
                <li key={topic.id} className="break-inside-avoid py-2 font-serif text-xl leading-snug">
                  {topic.title}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  )
}
