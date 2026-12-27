import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

import { Injectable, Logger } from '@nestjs/common'

const execFileAsync = promisify(execFile)

export interface ExecuteCodeDto {
  language: 'python' | 'java' | 'cpp' | 'c++' | 'javascript' | 'typescript' | 'sql'
  code: string
  stdin?: string | undefined
}

export interface ExecuteCodeResult {
  success: boolean
  output: string
  error?: string | null
  compilerError?: string | null
  exitCode?: number | null
  executionTimeMs: number
  language: string
}

interface SqliteStatement {
  all(): unknown[]
}

interface SqliteDatabase {
  prepare(sql: string): SqliteStatement
  exec(sql: string): void
}

interface NodeSqliteModule {
  DatabaseSync: new (path: string) => SqliteDatabase
}

interface ExecFileError {
  stdout?: string
  stderr?: string
  message?: string
  code?: number | null
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const msg = (err as { message?: unknown }).message
    if (typeof msg === 'string') return msg
  }
  return String(err)
}

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) return 'NULL'
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  ) {
    return String(value)
  }
  return JSON.stringify(value)
}

const WANDBOX_COMPILERS: Record<string, string> = {
  python: 'cpython-3.12.7',
  java: 'openjdk-jdk-21+35',
  cpp: 'gcc-13.2.0',
  'c++': 'gcc-13.2.0',
  javascript: 'nodejs-20.17.0',
  typescript: 'nodejs-20.17.0',
}

@Injectable()
export class CodeRunnerService {
  private readonly logger = new Logger(CodeRunnerService.name)

  /**
   * Preprocesses code if needed for specific language runner requirements.
   * In single-file Java, removes `public class` modifier so OpenJDK compiler does not demand specific filenames.
   */
  private preprocessCode(language: string, code: string): string {
    const lang = language.toLowerCase()
    if (lang === 'java') {
      // Replace "public class <Name>" with "class <Name>"
      return code.replace(/\bpublic\s+class\s+([A-Za-z0-9_]+)/g, 'class $1')
    }
    return code
  }

  /**
   * Executes code using Wandbox API with timeout protection and fallbacks.
   */
  public async executeCode(dto: ExecuteCodeDto): Promise<ExecuteCodeResult> {
    const { language, stdin = '' } = dto
    const normalizedLang = language.toLowerCase().trim()
    const processedCode = this.preprocessCode(normalizedLang, dto.code)

    const startTime = Date.now()

    // Fast-path 1: SQL in-memory execution
    if (normalizedLang === 'sql') {
      return this.executeSql(processedCode)
    }

    // Fast-path 2: local Python execution if available and on python
    if (normalizedLang === 'python') {
      try {
        const localResult = await this.tryLocalPython(processedCode, stdin)
        if (localResult) {
          return localResult
        }
      } catch (err) {
        this.logger.debug(`Local python runner skipped, falling back to Wandbox: ${String(err)}`)
      }
    }

    const compiler = WANDBOX_COMPILERS[normalizedLang] ?? 'cpython-3.12.7'

    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => {
        controller.abort()
      }, 12000)

      const response = await fetch('https://wandbox.org/api/compile.json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compiler,
          code: processedCode,
          stdin,
        }),
        signal: controller.signal,
      })

      clearTimeout(timeout)

      if (!response.ok) {
        const text = await response.text()
        return {
          success: false,
          output: '',
          error: `Compiler service returned HTTP ${String(response.status)}: ${text}`,
          executionTimeMs: Date.now() - startTime,
          language: normalizedLang,
        }
      }

      const data = (await response.json()) as {
        status?: string
        signal?: string
        compiler_output?: string
        compiler_error?: string
        compiler_message?: string
        program_output?: string
        program_error?: string
        program_message?: string
      }

      const executionTimeMs = Date.now() - startTime
      const programOutput = data.program_output ?? ''
      const programError = data.program_error ?? ''
      const compilerError = data.compiler_error ?? data.compiler_message ?? ''

      const hasError =
        (Boolean(data.status) && data.status !== '0') ||
        compilerError.length > 0 ||
        programError.length > 0
      let combinedOutput =
        programOutput.length > 0
          ? programOutput
          : compilerError.length > 0
            ? compilerError
            : programError

      if (programError.includes('EOFError') || combinedOutput.includes('EOFError')) {
        combinedOutput +=
          '\n\n💡 [Lumora Tip] EOFError occurred because standard input was empty. Click "Standard Input (stdin)" below the editor to provide values for input().'
      }

      return {
        success: !hasError || (programOutput.length > 0 && compilerError.length === 0),
        output: combinedOutput || 'Program executed with no output.',
        error: programError.length > 0 ? programError : null,
        compilerError: compilerError.length > 0 ? compilerError : null,
        exitCode: data.status ? Number.parseInt(data.status, 10) : 0,
        executionTimeMs,
        language: normalizedLang,
      }
    } catch (err: unknown) {
      const executionTimeMs = Date.now() - startTime
      this.logger.error(`Code execution error for ${normalizedLang}:`, err)

      if (err instanceof Error && err.name === 'AbortError') {
        return {
          success: false,
          output: '',
          error: 'Execution Timed Out (12,000ms limit reached). Please check for infinite loops.',
          executionTimeMs,
          language: normalizedLang,
        }
      }

      return {
        success: false,
        output: '',
        error: `Execution error: ${getErrorMessage(err)}`,
        executionTimeMs,
        language: normalizedLang,
      }
    }
  }

  /**
   * Executes SQL scripts in an isolated in-memory SQLite database and formats results as ASCII tables.
   */
  public executeSql(sqlCode: string): ExecuteCodeResult {
    const t0 = Date.now()
    if (!sqlCode || sqlCode.trim().length === 0) {
      return {
        success: true,
        output: '-- Empty SQL query. Write CREATE, INSERT, or SELECT queries to run.',
        error: null,
        exitCode: 0,
        executionTimeMs: 0,
        language: 'sql',
      }
    }

    try {
      // Use dynamic require of node:sqlite for safety
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { DatabaseSync } = require('node:sqlite') as NodeSqliteModule
      const db = new DatabaseSync(':memory:')

      // Clean statements split by semicolon
      const statements = sqlCode
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)

      const outputParts: string[] = []

      for (const stmt of statements) {
        const isQuery = /^\s*(SELECT|PRAGMA|WITH|EXPLAIN)/i.test(stmt)
        if (isQuery) {
          const rows = db.prepare(stmt).all() as Record<string, unknown>[]
          outputParts.push(`> ${stmt};`)
          outputParts.push(this.formatAsciiTable(rows))
        } else {
          db.exec(stmt)
          outputParts.push(`> ${stmt};\nOK (Statement executed successfully)`)
        }
      }

      return {
        success: true,
        output: outputParts.join('\n\n') || 'OK (No output produced)',
        error: null,
        exitCode: 0,
        executionTimeMs: Date.now() - t0,
        language: 'sql',
      }
    } catch (err: unknown) {
      const message = getErrorMessage(err)
      return {
        success: false,
        output: '',
        error: `[SQL Error] ${message}`,
        compilerError: message,
        exitCode: 1,
        executionTimeMs: Date.now() - t0,
        language: 'sql',
      }
    }
  }

  private formatAsciiTable(rows: Record<string, unknown>[]): string {
    if (rows.length === 0) {
      return '(0 rows returned)'
    }

    const first = rows[0]
    if (!first) return '(0 rows returned)'

    const keys = Object.keys(first)
    if (keys.length === 0) return '(0 columns)'

    const colWidths: Record<string, number> = {}

    for (const k of keys) {
      colWidths[k] = k.length
    }

    for (const row of rows) {
      for (const k of keys) {
        const valStr = formatCellValue(row[k])
        if (valStr.length > (colWidths[k] ?? 0)) {
          colWidths[k] = valStr.length
        }
      }
    }

    const border = '+' + keys.map((k) => '-'.repeat((colWidths[k] ?? 0) + 2)).join('+') + '+'
    const header = '|' + keys.map((k) => ` ${k.padEnd(colWidths[k] ?? 0)} `).join('|') + '|'

    const body = rows.map((row) => {
      return (
        '|' +
        keys
          .map((k) => {
            const val = formatCellValue(row[k])
            return ` ${val.padEnd(colWidths[k] ?? 0)} `
          })
          .join('|') +
        '|'
      )
    })

    return [
      border,
      header,
      border,
      ...body,
      border,
      `(${String(rows.length)} row${rows.length === 1 ? '' : 's'})`,
    ].join('\n')
  }

  /**
   * Attempts local python execution via child_process if available.
   */
  private async tryLocalPython(code: string, stdin?: string): Promise<ExecuteCodeResult | null> {
    const t0 = Date.now()
    try {
      const child = execFileAsync('python', ['-c', code], {
        timeout: 5000,
        maxBuffer: 1024 * 512,
      })

      if (stdin && stdin.length > 0 && child.child.stdin) {
        child.child.stdin.write(stdin)
        child.child.stdin.end()
      }

      const { stdout, stderr } = await child
      return {
        success: stderr.trim().length === 0,
        output: stdout.length > 0 ? stdout : stderr || 'Execution finished with no output.',
        error: stderr.length > 0 ? stderr : null,
        exitCode: 0,
        executionTimeMs: Date.now() - t0,
        language: 'python',
      }
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null) {
        const execErr = err as ExecFileError
        if (execErr.stdout != null || execErr.stderr != null) {
          const out = execErr.stdout ?? ''
          const errOut = execErr.stderr ?? ''
          return {
            success: false,
            output: `${out}${errOut}`,
            error: errOut.length > 0 ? errOut : (execErr.message ?? null),
            exitCode: execErr.code ?? 1,
            executionTimeMs: Date.now() - t0,
            language: 'python',
          }
        }
      }
      return null
    }
  }
}
