import { z } from 'zod'

// Zod checks for `eval` otherwise, which the security rules in public/_headers forbid and report.
z.config({ jitless: true })
