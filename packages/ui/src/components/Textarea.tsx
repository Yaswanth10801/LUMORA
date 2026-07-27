/**
 * Textarea — planner.md Slice 1, Tier 1.
 * Auto-growing (scrollHeight sync) + optional character counter.
 */

import {
  forwardRef,
  useCallback,
  useLayoutEffect,
  useRef,
  type ChangeEvent,
  type TextareaHTMLAttributes,
} from 'react'

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean
  /** Grow with content instead of showing a scrollbar. */
  autoGrow?: boolean
  /** Show `n / maxLength` under the field. Requires `maxLength`. */
  showCount?: boolean
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { error = false, autoGrow = false, showCount = false, maxLength, className, onChange, ...rest },
  ref,
) {
  const innerRef = useRef<HTMLTextAreaElement>(null)
  // Merge the forwarded ref with the local one (no non-null assertions).
  const setRefs = useCallback(
    (node: HTMLTextAreaElement | null) => {
      innerRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref != null) ref.current = node
    },
    [ref],
  )

  const countRef = useRef<HTMLSpanElement>(null)

  // Size to any initial content (defaultValue) before first paint.
  useLayoutEffect(() => {
    const el = innerRef.current
    if (autoGrow && el) {
      el.style.height = 'auto'
      el.style.height = `${String(el.scrollHeight)}px`
    }
  }, [autoGrow])

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLTextAreaElement>) => {
      const el = e.currentTarget
      if (autoGrow) {
        el.style.height = 'auto'
        el.style.height = `${String(el.scrollHeight)}px`
      }
      if (countRef.current && maxLength != null) {
        countRef.current.textContent = `${String(el.value.length)} / ${String(maxLength)}`
        countRef.current.classList.toggle('char-counter--over', el.value.length >= maxLength)
      }
      onChange?.(e)
    },
    [autoGrow, maxLength, onChange],
  )

  const classes = [
    'textarea',
    autoGrow ? 'textarea--autogrow' : '',
    error ? 'textarea--error' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <>
      <textarea
        ref={setRefs}
        className={classes}
        maxLength={maxLength}
        aria-invalid={error || undefined}
        onChange={handleChange}
        {...rest}
      />
      {showCount && maxLength != null && (
        <span ref={countRef} className="char-counter text-caption" aria-hidden>
          0 / {maxLength}
        </span>
      )}
    </>
  )
})
