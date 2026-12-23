import type { Topic } from './schemas/topic'

const titles = [
  'Psychology & Neuroscience', 'Aerospace Engineering', 'Mechanical Engineering', 'Computer Science',
  'Law & Political Science', 'Economics & Finance', 'History & Civilization', 'Mathematics', 'Physics',
  'Chemistry & Materials Science', 'Biology & Biotechnology', 'International Relations', 'Philosophy & Logic',
  'Architecture & Civil Engineering', 'Automotive Engineering',
]
const order = '0123456789ABCDE'

/**
 * Ids are fixed so that two devices that start separately do not end up with two copies after syncing.
 * Dates are 0 so that any edit the person made, on any device or in any backup, counts as newer.
 */
export function initialDisciplines(): Topic[] {
  return titles.map((title, i) => ({
    id: `00000000-0000-7000-8000-${String(i + 1).padStart(12, '0')}`,
    parentId: null,
    title,
    sortKey: `a${order[i]}`,
    favorite: false,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    rev: 0,
  }))
}
