import { describe, expect, it } from 'vitest'

import { DagValidatorService } from './dag-validator.service'
import { COMPREHENSIVE_KNOWLEDGE_GRAPH_SEEDS } from './knowledge-graph.seed'

describe('DagValidatorService', () => {
  const validator = new DagValidatorService()

  it('validates a correct linear DAG (A -> B -> C)', () => {
    const nodes = ['A', 'B', 'C']
    const edges = [
      { source: 'A', target: 'B' },
      { source: 'B', target: 'C' },
    ]

    const result = validator.validateDag(nodes, edges)
    expect(result.isValid).toBe(true)
    expect(result.hasCycle).toBe(false)
    expect(result.rootNodes).toEqual(['A'])
    expect(result.leafNodes).toEqual(['C'])
  })

  it('validates a multiple-prerequisite DAG (Linear Algebra + Python -> ML -> Deep Learning)', () => {
    const nodes = ['python', 'linalg', 'ml', 'dl']
    const edges = [
      { source: 'python', target: 'ml' },
      { source: 'linalg', target: 'ml' },
      { source: 'ml', target: 'dl' },
    ]

    const result = validator.validateDag(nodes, edges)
    expect(result.isValid).toBe(true)
    expect(result.rootNodes).toContain('python')
    expect(result.rootNodes).toContain('linalg')
    expect(result.leafNodes).toEqual(['dl'])
  })

  it('detects a 3-node cycle (A -> B -> C -> A)', () => {
    const nodes = ['A', 'B', 'C']
    const edges = [
      { source: 'A', target: 'B' },
      { source: 'B', target: 'C' },
      { source: 'C', target: 'A' },
    ]

    const result = validator.validateDag(nodes, edges)
    expect(result.isValid).toBe(false)
    expect(result.hasCycle).toBe(true)
    expect(
      result.errors.some((e) => e.includes('Cycle detected') || e.includes('no root skills')),
    ).toBe(true)
  })

  it('rejects self-dependencies (A -> A)', () => {
    const nodes = ['A', 'B']
    const edges = [
      { source: 'A', target: 'A' },
      { source: 'A', target: 'B' },
    ]

    const result = validator.validateDag(nodes, edges)
    expect(result.isValid).toBe(false)
    expect(result.errors.some((e) => e.includes('Self-dependency'))).toBe(true)
  })

  it('verifies COMPREHENSIVE_KNOWLEDGE_GRAPH_SEEDS is completely acyclic and valid', () => {
    const nodeIds = COMPREHENSIVE_KNOWLEDGE_GRAPH_SEEDS.map((s) => s.slug)
    const edges: { source: string; target: string }[] = []

    for (const skill of COMPREHENSIVE_KNOWLEDGE_GRAPH_SEEDS) {
      for (const pre of skill.prerequisiteSlugs) {
        edges.push({ source: pre, target: skill.slug })
      }
    }

    const result = validator.validateDag(nodeIds, edges)
    expect(result.isValid).toBe(true)
    expect(result.hasCycle).toBe(false)
    expect(result.rootNodes.length).toBeGreaterThanOrEqual(2)
  })
})
