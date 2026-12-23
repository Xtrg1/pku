import type { Topic } from '@/data/schemas/topic'

export type TopicNode = { topic: Topic; children: TopicNode[] }

/** `topics` is expected in display order. */
export function buildTree(topics: Topic[]): TopicNode[] {
  const nodes = new Map(topics.map((topic) => [topic.id, { topic, children: [] as TopicNode[] }]))
  const roots: TopicNode[] = []
  for (const node of nodes.values()) {
    const parent = node.topic.parentId === null ? undefined : nodes.get(node.topic.parentId)
    ;(parent ? parent.children : roots).push(node)
  }
  return roots
}

/** From the discipline down to the topic itself. */
export function pathTo(topics: Topic[], id: string | null): Topic[] {
  const byId = new Map(topics.map((t) => [t.id, t]))
  const path: Topic[] = []
  for (let at = id === null ? undefined : byId.get(id); at && !path.includes(at); at = byId.get(at.parentId ?? '')) path.unshift(at)
  return path
}

/** Every topic with its depth, in the order a person would read the tree. */
export function flatten(nodes: TopicNode[], depth = 0): { topic: Topic; depth: number }[] {
  return nodes.flatMap(({ topic, children }) => [{ topic, depth }, ...flatten(children, depth + 1)])
}

/** How many articles each topic holds, counting everything below it. Empty topics are left out. */
export function countArticles(topics: Topic[], articles: { topicId: string | null }[]) {
  const direct = new Map<string | null, number>()
  for (const { topicId } of articles) direct.set(topicId, (direct.get(topicId) ?? 0) + 1)
  const counts = new Map<string, number>()
  for (const [topicId, n] of direct) {
    for (const { id } of pathTo(topics, topicId)) counts.set(id, (counts.get(id) ?? 0) + n)
  }
  return counts
}
