# Lumora — Brand Palette (Owner-Provided Base Hues)

**Received:** 2026-07-26, from the owner
**Status:** 🎨 SAVED FOR LATER — not yet applied. Placeholder palette remains active.
**Applied via:** the swap procedure in `planner.md` §12.3 (single file, `palette.css`)

---

## The colours

| Hex | RGB | Name | Character |
|---|---|---|---|
| `#FFEBD3` | 255 235 211 | Warm Cream | Soft peach-cream, very light |
| `#D2B0FF` | 210 176 255 | Soft Lavender | Pastel violet |
| `#F5CCCB` | 245 204 203 | Blush Rose | Muted warm pink |

*(The owner wrote `##f5cccb`; recorded as `#F5CCCB` — obvious double-hash typo.)*

The mood these set: **warm, soft, calm, pastel-premium** — a gentler direction than the current
indigo/violet placeholder. This suits Lumora's "calm, focused, quietly intelligent" brief well.

---

## ⚠️ What these are and are not

These are **base hues**, not a complete palette. All three are very light (luminance ≈ 78–92%):

| Test | Result |
|---|---|
| White text on `#D2B0FF` | ≈ 1.9:1 — **fails** AA (needs 4.5:1) |
| `#D2B0FF` text on white | ≈ 1.9:1 — **fails** |
| White text on `#F5CCCB` | ≈ 1.5:1 — **fails** |

So none of them can directly be a button colour, link colour, or text colour. That is normal
and expected — the Part 12.3 contract requires each family as an **11-step scale (50→950)**,
and these three sit around the 200–300 step of their scales. The darker steps (600–800) that
buttons and text need must be **generated from these hues**.

---

## Suggested family mapping (decide at swap time)

| Family | Seed | Reasoning |
|---|---|---|
| `brand` | `#D2B0FF` (hue ≈ 270°, violet) | The most "identity"-capable of the three; violet also matches the AI-accent character |
| `accent` | `#F5CCCB` (hue ≈ 1°, rose) | Warm counterpoint to the violet; highlights and warm moments |
| Warm neutrals / canvas tint | `#FFEBD3` (hue ≈ 34°) | Too close to white for a family of its own; ideal as the light-mode canvas warmth and the warm end of the neutral ramp |
| `success` / `warning` / `danger` / `info` | generate to harmonise | Keep them pastel-leaning to match, but with functional 600–700 steps that pass AA |

---

## How to generate the full scales (the "later" step)

Give Gemini (or any palette tool) this exact instruction — it is the §12.3 contract plus these
seeds:

> Generate a UI colour system seeded on these brand hues:
> - brand: #D2B0FF (keep this as approximately the 300 step)
> - accent: #F5CCCB (approximately the 200–300 step)
> - warm neutral tint: #FFEBD3 influencing the light-mode neutral ramp
>
> Produce: six families (brand, accent, success, warning, danger, info), eleven steps each
> (50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950), plus a neutral family with thirteen
> steps (0, 50, 100…900, 950, 1000) carrying a subtle warm cast from #FFEBD3 in the light
> steps. Perceptually even spacing (OKLCH). Constraints: step 600 on white AND step 400 on the
> neutral-900 must both clear 4.5:1 contrast. The palette must work on BOTH light and dark
> backgrounds — dark mode is the default. Output hex, one family per block.

Then follow `planner.md` §12.3 "The swap procedure":
1. Convert hex → space-separated RGB channels
2. Replace **only** the raw scales in `packages/ui/src/tokens/palette.css`
3. Run `pnpm ui:contrast` — fix failures by re-pointing *semantic* tokens, never components
4. Check Storybook/Foundation page in both themes
5. Commit as `feat(ui): apply final brand palette`

Target: under 30 minutes, zero component edits.

---

## Also worth updating at swap time

`AmbientBackground` blob hues follow `--brand-500` / `--accent-500` automatically via CSS vars —
no code change needed. The lavender/blush ambience will simply appear.
