import { Injectable } from '@nestjs/common'

export interface GraphEdge {
  source: string
  target: string
  relationship?: string
}

export interface GraphValidationResult {
  isValid: boolean
  hasCycle: boolean
  cyclePath?: string[] | undefined
  errors: string[]
  rootNodes: string[]
  leafNodes: string[]
}

@Injectable()
export class DagValidatorService {
  /**
   * Validates that a skill graph is a Directed Acyclic Graph (DAG) with valid edges.
   */
  validateDag(nodeIds: string[], edges: GraphEdge[]): GraphValidationResult {
    const errors: string[] = []
    const nodeSet = new Set(nodeIds)

    // 1. Check for empty nodes
    if (nodeIds.length === 0) {
      return {
        isValid: false,
        hasCycle: false,
        errors: ['Graph must contain at least one skill node.'],
        rootNodes: [],
        leafNodes: [],
      }
    }

    // 2. Validate edge endpoints and self-dependencies
    const validEdges: GraphEdge[] = []
    for (const edge of edges) {
      if (!nodeSet.has(edge.source)) {
        errors.push(`Edge references non-existent source skill '${edge.source}'`)
        continue
      }
      if (!nodeSet.has(edge.target)) {
        errors.push(`Edge references non-existent target skill '${edge.target}'`)
        continue
      }
      if (edge.source === edge.target) {
        errors.push(`Self-dependency detected on skill '${edge.source}'`)
        continue
      }
      validEdges.push(edge)
    }

    // 3. Build Adjacency List & In-Degrees
    const adj = new Map<string, string[]>()
    const inDegree = new Map<string, number>()

    for (const id of nodeIds) {
      adj.set(id, [])
      inDegree.set(id, 0)
    }

    for (const edge of validEdges) {
      adj.get(edge.source)?.push(edge.target)
      inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1)
    }

    // 4. Kahn's Algorithm for Topological Sort & Cycle Detection
    const queue: string[] = []
    const rootNodes: string[] = []
    const leafNodes: string[] = []

    for (const [id, deg] of inDegree.entries()) {
      if (deg === 0) {
        queue.push(id)
        rootNodes.push(id)
      }
      if ((adj.get(id)?.length ?? 0) === 0) {
        leafNodes.push(id)
      }
    }

    if (rootNodes.length === 0 && nodeIds.length > 0) {
      errors.push('Graph has no root skills (every skill has prerequisites, creating a cycle).')
    }

    let visitedCount = 0
    while (queue.length > 0) {
      const current = queue.shift()
      if (!current) continue
      visitedCount++

      const neighbors = adj.get(current) ?? []
      for (const next of neighbors) {
        const currentIn = (inDegree.get(next) ?? 1) - 1
        inDegree.set(next, currentIn)
        if (currentIn === 0) {
          queue.push(next)
        }
      }
    }

    const hasCycle = visitedCount < nodeIds.length
    let cyclePath: string[] | undefined

    if (hasCycle) {
      errors.push('Cycle detected in skill prerequisite relationships.')
      cyclePath = this.findCyclePath(nodeIds, validEdges)
    }

    return {
      isValid: errors.length === 0 && !hasCycle,
      hasCycle,
      cyclePath,
      errors,
      rootNodes,
      leafNodes,
    }
  }

  /**
   * Finds a concrete cycle path (e.g. A -> B -> C -> A) using DFS.
   */
  private findCyclePath(nodeIds: string[], edges: GraphEdge[]): string[] | undefined {
    const adj = new Map<string, string[]>()
    for (const id of nodeIds) {
      adj.set(id, [])
    }
    for (const e of edges) {
      adj.get(e.source)?.push(e.target)
    }

    const visited = new Set<string>()
    const recStack = new Set<string>()
    const parent = new Map<string, string>()

    for (const id of nodeIds) {
      if (visited.has(id)) continue

      const cycle = this.dfsCycle(id, adj, visited, recStack, parent)
      if (cycle) return cycle
    }
    return undefined
  }

  private dfsCycle(
    u: string,
    adj: Map<string, string[]>,
    visited: Set<string>,
    recStack: Set<string>,
    parent: Map<string, string>,
  ): string[] | undefined {
    visited.add(u)
    recStack.add(u)

    for (const v of adj.get(u) ?? []) {
      if (!visited.has(v)) {
        parent.set(v, u)
        const res = this.dfsCycle(v, adj, visited, recStack, parent)
        if (res) return res
      } else if (recStack.has(v)) {
        // Cycle found from v to u
        const path = [v, u]
        let curr = u
        while (parent.has(curr) && parent.get(curr) !== v) {
          const next = parent.get(curr)
          if (!next) break
          curr = next
          path.push(curr)
        }
        path.push(v)
        return path.reverse()
      }
    }

    recStack.delete(u)
    return undefined
  }

  /**
   * Auto-repairs a graph by pruning edges that induce cycles.
   */
  pruneCycles(nodeIds: string[], edges: GraphEdge[]): GraphEdge[] {
    const safeEdges: GraphEdge[] = []
    for (const candidate of edges) {
      if (candidate.source === candidate.target) continue
      const testSet = [...safeEdges, candidate]
      const validation = this.validateDag(nodeIds, testSet)
      if (!validation.hasCycle) {
        safeEdges.push(candidate)
      }
    }
    return safeEdges
  }
}
