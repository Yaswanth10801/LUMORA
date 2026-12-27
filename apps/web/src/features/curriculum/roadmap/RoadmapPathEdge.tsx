import { BaseEdge, type EdgeProps, getBezierPath } from '@xyflow/react'

export interface RoadmapEdgeData extends Record<string, unknown> {
  isCompleted?: boolean
  isActive?: boolean
  isHighlighted?: boolean
  isPassingLight?: boolean
  onLightArrived?: () => void
}

export function RoadmapPathEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  markerEnd,
}: EdgeProps) {
  const edgeData = (data as RoadmapEdgeData | undefined) ?? {}
  const isCompleted = edgeData.isCompleted
  const isActive = edgeData.isActive
  const isHighlighted = edgeData.isHighlighted
  const isPassingLight = edgeData.isPassingLight

  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.35,
  })

  // Color logic
  let strokeColor = 'rgba(71, 85, 105, 0.45)' /* token-allow */
  let strokeWidth = 2
  let strokeDasharray = '4 6'

  if (isPassingLight) {
    strokeColor = '#38bdf8' /* token-allow */
    strokeWidth = 3
    strokeDasharray = '6 6'
  } else if (isHighlighted || isActive) {
    strokeColor = '#38bdf8' /* token-allow */
    strokeWidth = 2.5
    strokeDasharray = '4 6'
  } else if (isCompleted) {
    strokeColor = 'rgba(56, 189, 248, 0.55)' /* token-allow */
    strokeWidth = 2
  }

  return (
    <>
      <defs>
        <filter id={`particle-glow-${id}`} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="3" result="blur1" />
          <feGaussianBlur stdDeviation="6" result="blur2" />
          <feMerge>
            <feMergeNode in="blur2" />
            <feMergeNode in="blur1" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Base Dotted Curved Edge */}
      <BaseEdge
        id={id}
        path={edgePath}
        {...(markerEnd ? { markerEnd } : {})}
        style={{
          stroke: strokeColor,
          strokeWidth,
          strokeDasharray,
          transition: 'stroke 0.3s ease, stroke-width 0.3s ease',
        }}
      />

      {/* Signature Lumora Completion Flow: Glowing traveling particle */}
      {isPassingLight && (
        <g className="roadmap-light-particle">
          {/* Outer glowing halo particle */}
          <circle
            r="10"
            fill="none"
            stroke="#38bdf8" /* token-allow */
            strokeWidth="2"
            opacity="0.75"
          >
            <animateMotion dur="1.2s" repeatCount="1" fill="freeze" path={edgePath} />
          </circle>

          {/* Intense center light particle */}
          <circle r="5" fill="#e0f2fe" /* token-allow */ filter={`url(#particle-glow-${id})`}>
            <animateMotion dur="1.2s" repeatCount="1" fill="freeze" path={edgePath} />
          </circle>

          {/* Trailing secondary particle */}
          <circle r="3" fill="#38bdf8" /* token-allow */ opacity="0.8">
            <animateMotion dur="1.2s" begin="0.1s" repeatCount="1" fill="freeze" path={edgePath} />
          </circle>
        </g>
      )}
    </>
  )
}
