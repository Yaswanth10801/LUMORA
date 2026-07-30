import { Button, Icon } from '@lumora/ui'
import { X } from 'lucide-react'
import { Outlet, useNavigate } from 'react-router-dom'

/**
 * Minimal chrome for the video player and the tutor, where distraction hurts
 * (`planner.md` Step 2.3). One way out, nothing else.
 */
export function FocusLayout() {
  const navigate = useNavigate()

  return (
    <div className="focus-layout">
      <header className="focus-layout__bar">
        <Button
          variant="ghost"
          size="sm"
          aria-label="Exit focus mode"
          onClick={() => {
            void navigate('/dashboard')
          }}
          iconStart={<Icon icon={X} size="sm" />}
        >
          Exit
        </Button>
      </header>
      <main className="focus-layout__content" id="main-content">
        <Outlet />
      </main>
    </div>
  )
}
