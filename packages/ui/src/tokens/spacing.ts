/**
 * SPACING — planner.md Part 12.5
 *
 * A 4px base grid. Only these values exist; `padding: 13px` is a
 * defect. Premium spacing rule: when unsure, use more.
 */

export const SPACE = {
  0: '0',
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  5: '20px',
  6: '24px',
  8: '32px',
  10: '40px',
  12: '48px',
  16: '64px',
  20: '80px',
  24: '96px',
} as const

export type Space = keyof typeof SPACE

/**
 * Premium spacing defaults — planner.md 12.5.
 * The most reliable way to make an interface feel expensive is
 * simply more space than feels necessary.
 */
export const SPACING_DEFAULTS = {
  /** Card interior. Large cards use 8. */
  cardPadding: SPACE[6],
  /** Page gutter: mobile / tablet / desktop. */
  pageGutter: { mobile: SPACE[6], tablet: SPACE[8], desktop: SPACE[12] },
  /** Vertical rhythm between major sections. */
  sectionGap: SPACE[12],
  /** Between form fields. */
  formFieldGap: SPACE[5],
  /** Between related items. */
  relatedGap: SPACE[3],
  /** Inline icon → text. */
  iconTextGap: SPACE[2],
} as const
