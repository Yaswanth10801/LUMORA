import React, { useState } from 'react'

interface CodePlaygroundProps {
  initialCode?: string | undefined
  onExplainCode?: ((code: string) => void) | undefined
}

interface WorkerResult {
  success: boolean
  logs?: string[]
  error?: string
}

export const CodePlayground: React.FC<CodePlaygroundProps> = ({
  initialCode = 'console.log("Hello Lumora Workspace!");\n\nconst numbers = [1, 2, 3, 4, 5];\nconst squared = numbers.map(n => n * n);\nconsole.log("Squared:", squared);',
  onExplainCode,
}) => {
  const [code, setCode] = useState(initialCode)
  const [output, setOutput] = useState<string[]>([])
  const [isRunning, setIsRunning] = useState(false)

  const handleRunCode = () => {
    setOutput([])
    setIsRunning(true)

    // Execute in an isolated Web Worker blob with a hard 5-second execution timeout
    const workerCode = `
      self.onmessage = function(e) {
        const logs = [];
        const originalLog = console.log;
        console.log = function(...args) {
          logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' '));
        };
        try {
          eval(e.data);
          self.postMessage({ success: true, logs: logs });
        } catch(err) {
          self.postMessage({ success: false, error: String(err) });
        }
      };
    `

    const blob = new Blob([workerCode], { type: 'application/javascript' })
    const worker = new Worker(URL.createObjectURL(blob))

    const timeout = setTimeout(() => {
      worker.terminate()
      setIsRunning(false)
      setOutput(['⚠️ Execution Timed Out (5000ms limit reached — hard sandbox safety enforced).'])
    }, 5000)

    worker.onmessage = (e: MessageEvent<WorkerResult>) => {
      clearTimeout(timeout)
      worker.terminate()
      setIsRunning(false)
      const res = e.data
      if (res.success) {
        setOutput(
          res.logs && res.logs.length > 0
            ? res.logs
            : ['Code executed successfully with no output.'],
        )
      } else {
        setOutput([`Error: ${String(res.error)}`])
      }
    }

    worker.postMessage(code)
  }

  return (
    <div
      className="code-playground-card"
      style={{
        borderRadius: '24px',
        background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
        backdropFilter: 'blur(24px)',
        border: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
        boxShadow: '0 20px 50px -10px rgb(var(--glass-shadow) / 0.3)',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
      }}
    >
      {/* Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '1.2rem' }}>💻</span>
          <h3
            style={{
              margin: 0,
              fontWeight: 800,
              fontSize: '1.05rem',
              color: 'rgb(var(--text-primary))',
            }}
          >
            Sandboxed Code Playground
          </h3>
          <span
            style={{
              fontSize: '0.75rem',
              padding: '2px 8px',
              borderRadius: '999px',
              background: 'rgb(var(--bg-sunken))',
              color: 'rgb(var(--text-secondary))',
            }}
          >
            Web Worker Sandbox (5s Timeout)
          </span>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          {onExplainCode && (
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={() => {
                onExplainCode(code)
              }}
              style={{ borderRadius: '999px' }}
            >
              ✨ Explain this code
            </button>
          )}
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={handleRunCode}
            disabled={isRunning}
            style={{ borderRadius: '999px', padding: '8px 20px', fontWeight: 700 }}
          >
            {isRunning ? 'Running...' : '▶ Run Code'}
          </button>
        </div>
      </div>

      {/* Editor & Console Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        {/* Editor */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span
            style={{ fontSize: '0.8rem', fontWeight: 600, color: 'rgb(var(--text-secondary))' }}
          >
            Editor (JavaScript / TypeScript)
          </span>
          <textarea
            className="textarea"
            value={code}
            onChange={(e) => {
              setCode(e.target.value)
            }}
            rows={12}
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.875rem',
              padding: '14px 18px',
              borderRadius: '16px',
              background: 'rgb(var(--bg-canvas))',
              color: 'rgb(var(--text-primary))',
              border: '1px solid rgb(var(--border-default))',
              lineHeight: 1.5,
              resize: 'vertical',
            }}
          />
        </div>

        {/* Console Output */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span
            style={{ fontSize: '0.8rem', fontWeight: 600, color: 'rgb(var(--text-secondary))' }}
          >
            Console Output
          </span>
          <div
            style={{
              minHeight: '260px',
              padding: '14px 18px',
              borderRadius: '16px',
              background: 'rgb(var(--bg-canvas))',
              border: '1px solid rgb(var(--border-default))',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.85rem',
              color: 'rgb(var(--text-brand))',
              overflowY: 'auto',
              whiteSpace: 'pre-wrap',
            }}
          >
            {output.length === 0 ? (
              <span style={{ color: 'rgb(var(--text-tertiary))' }}>
                Click "Run Code" to execute snippet...
              </span>
            ) : (
              output.map((line, i) => <div key={String(i)}>{line}</div>)
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
