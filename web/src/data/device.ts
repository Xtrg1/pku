export type StorageInfo = { usedBytes: number | null; isProtected: boolean | null }

/** null means this browser does not tell us. */
export async function readStorage(): Promise<StorageInfo> {
  const storage = navigator.storage as StorageManager | undefined
  const estimate = await storage?.estimate?.()
  return { usedBytes: estimate?.usage ?? null, isProtected: (await storage?.persisted?.()) ?? null }
}

/** Asks the browser not to clear our data when space runs low. The browser may say no. */
export async function protectStorage(): Promise<boolean> {
  return (await navigator.storage?.persist?.()) ?? false
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`
}
