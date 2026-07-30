/**
 * Toast — planner.md Slice 1, Tier 2.
 *
 * ToastProvider mounts a fixed viewport (floating elevation) where
 * toasts stack newest-last. Auto-dismiss (default 5s, `duration: 0`
 * to persist), optional action button, always a close button.
 * Errors announce assertively (role=alert), the rest politely.
 */

import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { ELEVATION } from '../tokens/elevation'

import { Button } from './Button'
import { Icon } from './Icon'

export type ToastVariant = 'info' | 'success' | 'warning' | 'error'

export interface ToastOptions {
  title: string
  description?: string
  variant?: ToastVariant
  /** Auto-dismiss after ms. Default 5000. Pass 0 to keep until closed. */
  duration?: number
  action?: { label: string; onClick: () => void }
}

interface ToastRecord extends ToastOptions {
  id: number
}

interface ToastContextValue {
  toast: (options: ToastOptions) => number
  dismiss: (id: number) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (ctx == null) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}

const VARIANT_ICON = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
} as const

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (options: ToastOptions) => {
      const id = nextId.current++
      setToasts((prev) => [...prev, { ...options, id }])
      const duration = options.duration ?? 5000
      if (duration > 0) {
        setTimeout(() => {
          dismiss(id)
        }, duration)
      }
      return id
    },
    [dismiss],
  )

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* `aria-label` is prohibited on a generic div — the viewport needs a
          role that accepts a name. `region` also lets screen-reader users jump
          to the toast stack as a landmark. */}
      <div className="toast-viewport" role="region" aria-label="Notifications" tabIndex={-1}>
        {toasts.map((t) => {
          const variant = t.variant ?? 'info'
          return (
            <div
              key={t.id}
              role={variant === 'error' ? 'alert' : 'status'}
              className={`toast toast--${variant} ${ELEVATION.floating.className}`}
            >
              <span className={`toast__icon toast__icon--${variant}`}>
                <Icon icon={VARIANT_ICON[variant]} />
              </span>
              <div className="toast__content">
                <p className="toast__title">{t.title}</p>
                {t.description != null && <p className="toast__description">{t.description}</p>}
              </div>
              {t.action != null && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    t.action?.onClick()
                    dismiss(t.id)
                  }}
                >
                  {t.action.label}
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                aria-label="Dismiss notification"
                iconStart={<Icon icon={X} size="sm" />}
                onClick={() => {
                  dismiss(t.id)
                }}
              />
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
