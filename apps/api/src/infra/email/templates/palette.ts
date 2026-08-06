/**
 * The one home for email colour — the counterpart to
 * `packages/ui/src/tokens/palette.css`, and the only file in `apps/api` allowed
 * to contain a colour literal.
 *
 * ⚠️ These values duplicate the app palette rather than importing it, and that
 * is not an oversight. `check-tokens.mjs` scans `apps/api/src` on the stated
 * assumption that "emails and PDFs will carry brand colours eventually, and they
 * must come from tokens too" — which turns out not to be achievable for email.
 * A CSS custom property requires a cascade the medium does not have: Outlook
 * renders through Word and does not implement `var()` at all, and Gmail strips
 * `<style>` blocks in several contexts, so a token reference degrades to no
 * colour rather than to a fallback. Email HTML has to carry literal values
 * inline on every element.
 *
 * So the rule is kept in the form that survives the medium: one file, changed
 * once, rather than one *repo-wide* file. A palette swap is two files instead of
 * one, and the second is this one. Recorded as D-010.
 *
 * ⚠️ Keep in step with `palette.css` by hand. Nothing enforces it — there is no
 * build step that could, because the app values are CSS custom properties
 * resolved in a browser and these are strings baked into an HTML document that
 * was already sent.
 */

export const EMAIL_COLOR = {
  background: '#f5f5f4',
  surface: '#ffffff',
  text: '#1c1917',
  muted: '#78716c',
  border: '#e7e5e4',
} as const
