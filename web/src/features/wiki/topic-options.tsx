import type { Topic } from '@/data/schemas/topic'
import { buildTree, flatten } from './topic-tree'

/** Options for a native select, indented by depth. Leaves out `without` and everything below it. */
export function TopicOptions({ topics, without }: { topics: Topic[]; without?: string }) {
  const tree = buildTree(topics.filter((t) => t.id !== without)).filter(({ topic }) => topic.parentId === null)
  return flatten(tree).map(({ topic, depth }) => (
    <option key={topic.id} value={topic.id}>
      {'\u2003'.repeat(depth) + topic.title}
    </option>
  ))
}
