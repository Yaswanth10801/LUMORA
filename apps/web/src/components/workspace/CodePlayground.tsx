import {
  Code2,
  Play,
  RotateCcw,
  Sparkles,
  BookmarkPlus,
  Copy,
  Check,
  Terminal,
  Clock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import React, { useState, useEffect, useRef, useCallback } from 'react'

import { workspaceApiService } from '../../services/workspace.service'

export type SupportedLanguage = 'python' | 'java' | 'cpp' | 'javascript'

interface LanguageConfig {
  id: SupportedLanguage
  name: string
  versionBadge: string
  icon: string
  defaultCode: string
}

const LANGUAGE_CONFIGS: Record<SupportedLanguage, LanguageConfig> = {
  python: {
    id: 'python',
    name: 'Python',
    versionBadge: 'Python 3.12',
    icon: '🐍',
    defaultCode: `# Python 3.12 Playground
def solve():
    print("Hello from Lumora Python Workspace!")
    numbers = [1, 2, 3, 4, 5]
    squares = [n ** 2 for n in numbers]
    print(f"Numbers: {numbers}")
    print(f"Squares: {squares}")
    print(f"Sum of squares: {sum(squares)}")

solve()
`,
  },
  java: {
    id: 'java',
    name: 'Java',
    versionBadge: 'Java 21 (OpenJDK)',
    icon: '☕',
    defaultCode: `// Java 21 Playground
import java.util.*;

class Main {
    public static void main(String[] args) {
        System.out.println("Hello from Lumora Java Workspace!");
        List<Integer> numbers = Arrays.asList(1, 2, 3, 4, 5);
        int sumOfSquares = numbers.stream()
            .mapToInt(n -> n * n)
            .sum();
        System.out.println("Numbers: " + numbers);
        System.out.println("Sum of squares: " + sumOfSquares);
    }
}
`,
  },
  cpp: {
    id: 'cpp',
    name: 'C++',
    versionBadge: 'C++ 20/23 (GCC 13)',
    icon: '⚡',
    defaultCode: `// C++ (GCC 13.2) Playground
#include <iostream>
#include <vector>
#include <numeric>

int main() {
    std::cout << "Hello from Lumora C++ Workspace!" << std::endl;
    std::vector<int> numbers = {1, 2, 3, 4, 5};
    int sum = 0;
    for (int n : numbers) {
        sum += n * n;
    }
    std::cout << "Numbers processed: 5" << std::endl;
    std::cout << "Sum of squares: " << sum << std::endl;
    return 0;
}
`,
  },
  javascript: {
    id: 'javascript',
    name: 'JavaScript',
    versionBadge: 'Node.js 20',
    icon: '📜',
    defaultCode: `// JavaScript (Node.js) Playground
console.log("Hello from Lumora JavaScript Workspace!");

const numbers = [1, 2, 3, 4, 5];
const squares = numbers.map(n => n * n);
const sum = squares.reduce((acc, curr) => acc + curr, 0);

console.log("Numbers:", numbers);
console.log("Squares:", squares);
console.log("Sum of squares:", sum);
`,
  },
}

interface CodePlaygroundProps {
  initialCode?: string | undefined
  initialLanguage?: SupportedLanguage | undefined
  onExplainCode?: ((code: string) => void) | undefined
}

export const CodePlayground: React.FC<CodePlaygroundProps> = ({
  initialCode,
  initialLanguage = 'python',
  onExplainCode,
}) => {
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>(initialLanguage)
  const [codeMap, setCodeMap] = useState<Record<SupportedLanguage, string>>({
    python:
      initialCode && initialLanguage === 'python'
        ? initialCode
        : LANGUAGE_CONFIGS.python.defaultCode,
    java:
      initialCode && initialLanguage === 'java' ? initialCode : LANGUAGE_CONFIGS.java.defaultCode,
    cpp: initialCode && initialLanguage === 'cpp' ? initialCode : LANGUAGE_CONFIGS.cpp.defaultCode,
    javascript:
      initialCode && initialLanguage === 'javascript'
        ? initialCode
        : LANGUAGE_CONFIGS.javascript.defaultCode,
  })

  const [stdin, setStdin] = useState('')
  const [showStdin, setShowStdin] = useState(false)
  const [output, setOutput] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [compilerError, setCompilerError] = useState<string | null>(null)
  const [isRunning, setIsRunning] = useState(false)
  const [executionTimeMs, setExecutionTimeMs] = useState<number | null>(null)
  const [exitCode, setExitCode] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [savedSuccess, setSavedSuccess] = useState(false)

  const currentCode = codeMap[selectedLanguage]
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const handleCodeChange = (newCode: string) => {
    setCodeMap((prev) => ({
      ...prev,
      [selectedLanguage]: newCode,
    }))
  }

  const handleReset = () => {
    const defaultSnippet = LANGUAGE_CONFIGS[selectedLanguage].defaultCode
    handleCodeChange(defaultSnippet)
    setOutput('')
    setError(null)
    setCompilerError(null)
    setExecutionTimeMs(null)
    setExitCode(null)
  }

  const handleRunCode = useCallback(async () => {
    if (isRunning) return
    setIsRunning(true)
    setError(null)
    setCompilerError(null)
    setOutput('Compiling and running on remote sandbox...')

    const t0 = Date.now()
    try {
      const res = await workspaceApiService.executeCode({
        language: selectedLanguage,
        code: currentCode,
        ...(showStdin && stdin ? { stdin } : {}),
      })

      setIsRunning(false)
      setOutput(res.output.length > 0 ? res.output : 'Execution finished with no output.')
      setError(res.error ?? null)
      setCompilerError(res.compilerError ?? null)
      setExitCode(res.exitCode ?? 0)
      setExecutionTimeMs(res.executionTimeMs ?? Date.now() - t0)
    } catch (err: unknown) {
      setIsRunning(false)
      setOutput('')
      const errMessage = err instanceof Error ? err.message : String(err)
      setError(errMessage.length > 0 ? errMessage : 'Execution failed. Please try again.')
      setExitCode(1)
      setExecutionTimeMs(Date.now() - t0)
    }
  }, [isRunning, selectedLanguage, currentCode, showStdin, stdin])

  const handleSaveSnippet = async () => {
    try {
      await workspaceApiService.saveSnippet({
        title: `${LANGUAGE_CONFIGS[selectedLanguage].name} Snippet (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`,
        language: selectedLanguage,
        code: currentCode,
      })
      setSavedSuccess(true)
      setTimeout(() => {
        setSavedSuccess(false)
      }, 2500)
    } catch (err) {
      console.warn('Failed to save snippet', err)
    }
  }

  const handleCopyOutput = () => {
    const textToCopy = [output, error, compilerError].find((s) => Boolean(s)) ?? ''
    if (!textToCopy) return
    void navigator.clipboard.writeText(textToCopy)
    setCopied(true)
    setTimeout(() => {
      setCopied(false)
    }, 2000)
  }

  // Keyboard shortcut: Ctrl+Enter / Cmd+Enter to run code
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        void handleRunCode()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [handleRunCode])

  return (
    <div
      className="code-playground-card"
      style={{
        borderRadius: '24px',
        background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
        backdropFilter: 'blur(28px)',
        border: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
        boxShadow: '0 24px 60px -12px rgb(var(--glass-shadow) / 0.35)',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
      }}
    >
      {/* ─── HEADER & LANGUAGE SELECTOR ─── */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '12px',
              background: 'rgb(var(--bg-brand-subtle))',
              display: 'grid',
              placeItems: 'center',
              color: 'rgb(var(--text-brand))',
            }}
          >
            <Code2 size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h3
                style={{
                  margin: 0,
                  fontWeight: 800,
                  fontSize: '1.15rem',
                  color: 'rgb(var(--text-primary))',
                  letterSpacing: '-0.01em',
                }}
              >
                Multi-Language Code Space
              </h3>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: '999px',
                  background: 'rgb(var(--bg-brand-primary) / 0.15)',
                  color: 'rgb(var(--text-brand))',
                  border: '1px solid rgb(var(--bg-brand-primary) / 0.3)',
                }}
              >
                {LANGUAGE_CONFIGS[selectedLanguage].versionBadge}
              </span>
            </div>
            <p
              style={{
                margin: '2px 0 0',
                fontSize: '0.8rem',
                color: 'rgb(var(--text-tertiary))',
              }}
            >
              Write, compile, and run code instantly in Python, Java, C++, and JavaScript.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={handleReset}
            title="Reset code to default template"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              borderRadius: '999px',
              fontSize: '0.8125rem',
            }}
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>

          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              void handleSaveSnippet()
            }}
            title="Save to your workspace snippets"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              borderRadius: '999px',
              fontSize: '0.8125rem',
              color: savedSuccess ? 'rgb(var(--text-success))' : undefined,
            }}
          >
            {savedSuccess ? <Check size={14} /> : <BookmarkPlus size={14} />}
            <span>{savedSuccess ? 'Saved!' : 'Save Snippet'}</span>
          </button>

          {onExplainCode && (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => {
                onExplainCode(currentCode)
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                borderRadius: '999px',
                fontSize: '0.8125rem',
              }}
            >
              <Sparkles size={14} />
              <span>Explain with Tutor</span>
            </button>
          )}

          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => {
              void handleRunCode()
            }}
            disabled={isRunning}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              borderRadius: '999px',
              padding: '8px 22px',
              fontWeight: 700,
              boxShadow: '0 8px 24px -4px rgb(var(--bg-brand-primary) / 0.45)',
            }}
          >
            <Play size={15} fill="currentColor" />
            <span>{isRunning ? 'Running...' : 'Run Code (Ctrl+↵)'}</span>
          </button>
        </div>
      </div>

      {/* ─── LANGUAGE SELECTOR TABS ─── */}
      <div
        style={{
          display: 'flex',
          gap: '8px',
          padding: '6px',
          borderRadius: '16px',
          background: 'rgb(var(--bg-sunken))',
          border: '1px solid rgb(var(--border-subtle))',
          alignSelf: 'flex-start',
        }}
      >
        {(Object.keys(LANGUAGE_CONFIGS) as SupportedLanguage[]).map((lang) => {
          const cfg = LANGUAGE_CONFIGS[lang]
          const isActive = selectedLanguage === lang
          return (
            <button
              key={lang}
              type="button"
              onClick={() => {
                setSelectedLanguage(lang)
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 16px',
                borderRadius: '12px',
                border: 'none',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '0.875rem',
                fontWeight: isActive ? 700 : 500,
                background: isActive ? 'rgb(var(--bg-brand-primary))' : 'transparent',
                color: isActive ? 'rgb(var(--text-on-brand))' : 'rgb(var(--text-secondary))',
                transition: 'all 160ms ease',
                boxShadow: isActive ? '0 4px 14px rgb(var(--bg-brand-primary) / 0.35)' : 'none',
              }}
            >
              <span>{cfg.icon}</span>
              <span>{cfg.name}</span>
            </button>
          )
        })}
      </div>

      {/* ─── MAIN EDITOR & CONSOLE SPLIT ─── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 0.85fr)',
          gap: '18px',
        }}
      >
        {/* LEFT COLUMN: CODE EDITOR */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span
              style={{
                fontSize: '0.8125rem',
                fontWeight: 600,
                color: 'rgb(var(--text-secondary))',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Code2 size={15} />
              <span>Editor &middot; {LANGUAGE_CONFIGS[selectedLanguage].name}</span>
            </span>

            {/* Toggle Stdin input button */}
            <button
              type="button"
              onClick={() => {
                setShowStdin(!showStdin)
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: showStdin ? 'rgb(var(--text-brand))' : 'rgb(var(--text-tertiary))',
                cursor: 'pointer',
                fontSize: '0.75rem',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span>Standard Input (stdin)</span>
              {showStdin ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>

          <textarea
            ref={textareaRef}
            className="textarea"
            value={currentCode}
            onChange={(e) => {
              handleCodeChange(e.target.value)
            }}
            rows={15}
            spellCheck={false}
            style={{
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
              fontSize: '0.875rem',
              padding: '16px 18px',
              borderRadius: '16px',
              background: 'rgb(var(--bg-canvas))',
              color: 'rgb(var(--text-primary))',
              border: '1px solid rgb(var(--border-default))',
              lineHeight: 1.6,
              resize: 'vertical',
              tabSize: 4,
            }}
          />

          {/* Collapsible Stdin Input Drawer */}
          {showStdin && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                marginTop: '4px',
                padding: '12px 14px',
                borderRadius: '14px',
                background: 'rgb(var(--bg-sunken))',
                border: '1px solid rgb(var(--border-subtle))',
              }}
            >
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    color: 'rgb(var(--text-secondary))',
                  }}
                >
                  Interactive Input (provided to input() / Scanner / cin)
                </span>
                <span style={{ fontSize: '0.7rem', color: 'rgb(var(--text-tertiary))' }}>
                  Passed line-by-line via stdin
                </span>
              </div>
              <textarea
                value={stdin}
                onChange={(e) => {
                  setStdin(e.target.value)
                }}
                placeholder="Type input values here (e.g. text or numbers for your program to read)..."
                rows={3}
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.8125rem',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: 'rgb(var(--bg-canvas))',
                  color: 'rgb(var(--text-primary))',
                  border: '1px solid rgb(var(--border-default))',
                  resize: 'vertical',
                }}
              />
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: TERMINAL CONSOLE OUTPUT */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span
              style={{
                fontSize: '0.8125rem',
                fontWeight: 600,
                color: 'rgb(var(--text-secondary))',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Terminal size={15} />
              <span>Console Output</span>
            </span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {executionTimeMs !== null && (
                <span
                  style={{
                    fontSize: '0.75rem',
                    color: 'rgb(var(--text-tertiary))',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Clock size={12} />
                  <span>{executionTimeMs}ms</span>
                </span>
              )}
              {exitCode !== null && (
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '1px 7px',
                    borderRadius: '6px',
                    background:
                      exitCode === 0
                        ? 'rgb(var(--bg-success-subtle))'
                        : 'rgb(var(--bg-danger-subtle))',
                    color: exitCode === 0 ? 'rgb(var(--text-success))' : 'rgb(var(--text-danger))',
                  }}
                >
                  exit {exitCode}
                </span>
              )}
              <button
                type="button"
                onClick={handleCopyOutput}
                title="Copy output to clipboard"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'rgb(var(--text-tertiary))',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.75rem',
                }}
              >
                {copied ? <Check size={13} color="rgb(var(--text-success))" /> : <Copy size={13} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div
            style={{
              minHeight: '340px',
              maxHeight: '440px',
              padding: '16px 18px',
              borderRadius: '16px',
              background: 'rgb(var(--neutral-900))',
              border: '1px solid rgb(var(--border-default))',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '0.85rem',
              color: 'rgb(var(--info-400))',
              overflowY: 'auto',
              whiteSpace: 'pre-wrap',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            {/* Terminal Header Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                paddingBottom: '8px',
                borderBottom: '1px solid rgb(var(--neutral-0) / 0.08)',
                fontSize: '0.75rem',
                color: 'rgb(var(--neutral-400))',
              }}
            >
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: 'rgb(var(--danger-400))',
                }}
              />
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: 'rgb(var(--warning-400))',
                }}
              />
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: 'rgb(var(--success-400))',
                }}
              />
              <span style={{ marginLeft: '6px' }}>lumora-sandbox &middot; {selectedLanguage}</span>
            </div>

            {/* Content Area */}
            {isRunning ? (
              <div style={{ color: 'rgb(var(--warning-300))', padding: '10px 0' }}>
                <span className="animate-pulse">
                  ● Executing {LANGUAGE_CONFIGS[selectedLanguage].name} code in isolated
                  environment...
                </span>
              </div>
            ) : compilerError ? (
              <div style={{ color: 'rgb(var(--danger-400))' }}>
                <div style={{ fontWeight: 700, marginBottom: '4px' }}>[Compiler Error]</div>
                <div>{compilerError}</div>
              </div>
            ) : error ? (
              <div style={{ color: 'rgb(var(--danger-400))' }}>
                <div style={{ fontWeight: 700, marginBottom: '4px' }}>[Runtime Error]</div>
                <div>{error}</div>
              </div>
            ) : output ? (
              <div style={{ color: 'rgb(var(--success-300))', lineHeight: 1.5 }}>{output}</div>
            ) : (
              <div
                style={{ color: 'rgb(var(--neutral-400))', fontStyle: 'italic', padding: '20px 0' }}
              >
                Click "Run Code" (or press Ctrl+Enter) to compile and execute your{' '}
                {LANGUAGE_CONFIGS[selectedLanguage].name} program.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
