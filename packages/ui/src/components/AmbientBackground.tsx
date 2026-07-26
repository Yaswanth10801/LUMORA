/**
 * AmbientBackground — planner.md Part 12.2.4.
 *
 * ⚠️ Glass over a flat colour is invisible — blur applied to nothing
 * produces nothing. This fixed layer is what every glass surface
 * actually blurs. Without it the whole system collapses into flat
 * boxes ("glass on nothing", failure mode #2 in 12.12).
 *
 * Composition, back to front:
 *   1. the canvas colour (from body background)
 *   2. two or three very soft radial gradients — brand and accent hue,
 *      8–14% opacity, 1200px+, off-centre
 *   3. a noise/grain overlay at ~2.5% — kills gradient banding on
 *      wide-gamut displays. Do not remove it.
 *   4. a barely-there vignette
 *
 * Rules:
 *   - static by default (no animation loops burning battery)
 *   - aria-hidden, pointer-events: none — invisible to a11y tree
 *   - blobs never sit directly behind long-form text (layout concern,
 *     enforced by keeping them near the viewport edges)
 */

import { memo } from 'react'

/**
 * Tiny tiling noise texture, generated once as an inline SVG data URI —
 * no asset request, ~300 bytes. fractalNoise at this baseFrequency reads
 * as fine film grain at 2–3% opacity.
 */
const NOISE_URI = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='128' height='128'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='128' height='128' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E")`

const layerBase = {
  position: 'fixed',
  inset: 0,
  pointerEvents: 'none',
} as const

export const AmbientBackground = memo(function AmbientBackground() {
  return (
    <div aria-hidden style={{ ...layerBase, zIndex: -1, overflow: 'hidden' }}>
      {/* 2 — gradient blobs. Colours come from the palette via CSS vars,
          so the Gemini palette swap restyles these for free. */}
      <div
        style={{
          ...layerBase,
          background: [
            `radial-gradient(1400px 900px at 18% -8%, rgb(var(--brand-500) / 0.12), transparent 60%)`,
            `radial-gradient(1200px 800px at 92% 12%, rgb(var(--accent-500) / 0.09), transparent 55%)`,
            `radial-gradient(1300px 1000px at 55% 108%, rgb(var(--brand-700) / 0.08), transparent 60%)`,
          ].join(', '),
        }}
      />
      {/* 3 — grain. ⚠️ Removing this brings back gradient banding. */}
      <div
        style={{
          ...layerBase,
          backgroundImage: NOISE_URI,
          backgroundRepeat: 'repeat',
          opacity: 0.025,
          mixBlendMode: 'overlay',
        }}
      />
      {/* 4 — vignette */}
      <div
        style={{
          ...layerBase,
          background: `radial-gradient(120% 120% at 50% 50%, transparent 65%, rgb(var(--bg-overlay) / 0.06) 100%)`,
        }}
      />
    </div>
  )
})
