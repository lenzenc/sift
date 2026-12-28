import { useMemo } from 'react'
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force'
import type { Graph } from '../../shared.ts'
import { pageHref } from '../context.ts'

const COLORS = ['#b7804f', '#679c87', '#9d92be']
const LIMIT = 40
interface Node extends SimulationNodeDatum { id: string; title: string; project: boolean; r: number }

export function TopicMap({ graph }: { graph: Graph }) {
  const { nodes, lines, box } = useMemo(() => {
    const degree = new Map<string, number>()
    for (const e of graph.edges) for (const id of e) degree.set(id, (degree.get(id) ?? 0) + 1)
    // Beyond a few dozen labels a map this size is unreadable, so keep the best connected.
    const nodes: Node[] = [...graph.nodes]
      .sort((a, b) => Number(b.project) - Number(a.project) || (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0))
      .slice(0, LIMIT)
      .map(n => ({ id: n.id, title: n.title, project: n.project, r: (n.project ? 12 : 6) + Math.min(6, n.weight * 0.8) }))
    const ids = new Set(nodes.map(n => n.id))
    const links = graph.edges.filter(e => e.every(id => ids.has(id))).map(([source, target]) => ({ source, target }))
    forceSimulation(nodes)
      .force('link', forceLink<Node, { source: string | Node; target: string | Node }>(links).id(n => n.id).distance(70))
      .force('charge', forceManyBody().strength(-190))
      .force('collide', forceCollide<Node>(n => n.r + 48))
      .force('x', forceX(0).strength(0.08)).force('y', forceY(0).strength(0.1)).force('center', forceCenter(0, 0))
      .stop().tick(250)
    const xs = nodes.map(n => n.x!), ys = nodes.map(n => n.y!)
    // Never zoom in past normal label size when there are only a few nodes.
    const w = Math.max(340, Math.max(...xs) - Math.min(...xs) + 120), h = Math.max(220, Math.max(...ys) - Math.min(...ys) + 70)
    const x = (Math.min(...xs) + Math.max(...xs) - w) / 2, y = (Math.min(...ys) + Math.max(...ys) + 20 - h) / 2
    return {
      nodes, lines: links as unknown as { source: Node; target: Node }[],
      box: `${x} ${y} ${w} ${h}`,
    }
  }, [graph])

  if (!nodes.length) return <p className="muted">Topics and projects appear here once notes have been processed.</p>
  return (
    <svg viewBox={box} role="group" aria-label="Topic map">
      {lines.map((l, i) => <line key={i} x1={l.source.x} y1={l.source.y} x2={l.target.x} y2={l.target.y} stroke="#a5b6a6" />)}
      {nodes.map((n, i) => (
        <a key={n.id} href={pageHref(n.id)} aria-label={n.title}>
          <g transform={`translate(${n.x} ${n.y})`}>
            <title>{n.title}</title>
            <circle r={n.r} fill={n.project ? '#225745' : COLORS[i % COLORS.length]} />
            <text y={n.r + 15} textAnchor="middle" fontSize="12" fill="#274338">{n.title.length > 20 ? n.title.slice(0, 19) + '…' : n.title}</text>
          </g>
        </a>
      ))}
    </svg>
  )
}
