import { useLiveQuery } from 'dexie-react-hooks'
import { type ReactNode, useEffect, useState } from 'react'
import { formatBytes, protectStorage, readStorage, type StorageInfo } from '@/data/device'
import { settings } from '@/data/repos/settings'
import { strings } from '@/strings/en'
import { Button } from '@/ui/button'
import { Choice } from '@/ui/choice'
import { Switch } from '@/ui/switch'

const t = strings.settings
const sizes = (['small', 'medium', 'large'] as const).map((value) => ({ value, label: t.textSizes[value] }))

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-10">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-3 divide-y divide-line rounded-lg bg-graphite px-5">{children}</div>
    </section>
  )
}

function Row({ title, detail, children }: { title: string; detail?: string; children?: ReactNode }) {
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

/** True once the service worker controls the page and has stored the app's files. */
function useOfflineReady() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let active = true
    void navigator.serviceWorker?.ready.then(() => active && setReady(true))
    return () => {
      active = false
    }
  }, [])
  return ready
}

export function SettingsPage() {
  const current = useLiveQuery(() => settings.get())
  const [storage, setStorage] = useState<StorageInfo>()
  const [refused, setRefused] = useState(false)
  const offlineReady = useOfflineReady()

  useEffect(() => {
    void readStorage().then(setStorage)
  }, [])

  async function protect() {
    setRefused(!(await protectStorage()))
    setStorage(await readStorage())
  }

  if (!current) return null

  const protection =
    storage?.isProtected === null
      ? t.protectionUnknown
      : storage?.isProtected
        ? t.protectionOn
        : refused
          ? t.protectionRefused
          : t.protectionOff

  return (
    <>
      <h1 className="font-serif text-3xl md:text-4xl">{t.title}</h1>

      <Group title={t.display}>
        <Row title={t.textSize}>
          <Choice label={t.textSize} value={current.textSize} options={sizes} onChange={(v) => void settings.set('textSize', v)} />
        </Row>
        <Row title={t.reduceMotion} detail={t.reduceMotionHelp}>
          <Switch
            aria-label={t.reduceMotion}
            checked={current.reduceMotion}
            onCheckedChange={(v) => void settings.set('reduceMotion', v)}
          />
        </Row>
      </Group>

      <Group title={t.device}>
        {storage && (
          <>
            <Row title={t.protection} detail={protection}>
              {storage.isProtected === false && (
                <Button variant="primary" onClick={() => void protect()}>
                  {t.protect}
                </Button>
              )}
            </Row>
            <Row title={t.used} detail={storage.usedBytes === null ? t.usedUnknown : formatBytes(storage.usedBytes)} />
          </>
        )}
        <Row title={t.offlineUse} detail={offlineReady ? t.offlineReady : t.offlineNotReady} />
      </Group>

      <Group title={t.about}>
        <Row title={t.version} detail={__APP_VERSION__} />
      </Group>
    </>
  )
}
