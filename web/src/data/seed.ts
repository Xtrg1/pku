import type { Topic } from './schemas/topic'

const titles = [
  'Psychology & Neuroscience', 'Aerospace Engineering', 'Mechanical Engineering', 'Computer Science',
  'Law & Political Science', 'Economics & Finance', 'History & Civilization', 'Mathematics', 'Physics',
  'Chemistry & Materials Science', 'Biology & Biotechnology', 'International Relations', 'Philosophy & Logic',
  'Architecture & Civil Engineering', 'Automotive Engineering',
]
const order = '0123456789ABCDE'

/** Ids are fixed so that two devices that start separately do not end up with two copies after syncing. */
export function initialDisciplines(now: number): Topic[] {
  return titles.map((title, i) => ({
    id: `00000000-0000-7000-8000-${String(i + 1).padStart(12, '0')}`,
    parentId: null,
    title,
    sortKey: `a${order[i]}`,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    rev: 0,
  }))
}
