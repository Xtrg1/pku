import { Link } from 'react-router'
import { strings } from '@/strings/en'
import { Button } from '@/ui/button'

function Problem({ title, body }: { title: string; body: string }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-lg content-center gap-4 p-6">
      <h1 className="font-serif text-2xl">{title}</h1>
      <p className="text-muted">{body}</p>
      <Button variant="primary" className="justify-self-start" onClick={() => location.reload()}>
        {strings.errors.reload}
      </Button>
    </main>
  )
}

export const StorageBlocked = () => <Problem title={strings.errors.storageTitle} body={strings.errors.storageBody} />
export const RouteError = () => <Problem title={strings.errors.title} body={strings.errors.body} />

export function NotFound() {
  return (
    <div className="grid justify-items-start gap-4">
      <h1 className="font-serif text-3xl">{strings.errors.notFound}</h1>
      <Link to="/" className="text-blue underline underline-offset-4">
        {strings.errors.goHome}
      </Link>
    </div>
  )
}
