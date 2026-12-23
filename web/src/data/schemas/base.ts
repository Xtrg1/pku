import { z } from 'zod'

/** Fields every synced record has. `rev` is the last server version seen, 0 until the first sync. */
export const recordBase = z.object({
  id: z.uuid(),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  deletedAt: z.number().int().nonnegative().nullable(),
  rev: z.number().int().nonnegative(),
})
