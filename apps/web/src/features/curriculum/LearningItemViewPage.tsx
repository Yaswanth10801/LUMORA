import { Button, Card } from '@lumora/ui'
import { Play, Search, Video, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'

import { api } from '../../lib/api'
import { roadmapService } from '../../services/roadmap.service'
import {
  tutorApiService,
  type TutorMessageItem,
  type TutorMode,
} from '../../services/tutor.service'
import { workspaceApiService } from '../../services/workspace.service'
import { youtubeApiService, type YouTubeSearchResultItem } from '../../services/youtube.service'
import {
  isYouTubeBoilerplate,
  synthesizeTranscriptIntoCoreNotes,
} from '../../utils/transcriptNoteSynthesizer'

import {
  LessonAITutorPanel,
  LessonAlternativeResources,
  LessonContent,
  LessonHeader,
  LessonNavigation,
  LessonSkillSection,
  LessonVideoSection,
  type AlternativeResourceItem,
  type ChapterItem,
  type LabDetails,
  type LabPlatformLink,
  type LessonSkillItem,
  type QuizQuestion,
  type TranscriptSegment,
} from './lesson'
import { resolveTopicVideo } from './topicVideos'

import type { ApiRoadmap, ApiRoadmapItem, ApiRoadmapModule } from './roadmap/roadmapAdapter'
import type { LumoraPlayerRef } from '../../components/LumoraPlayer'

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${String(m)}:${s.toString().padStart(2, '0')}`
}

function pickText(...values: (string | null | undefined)[]): string {
  for (const v of values) {
    if (v && v.length > 0) return v
  }
  return ''
}

function positiveOr(value: number | undefined, fallback: number): number {
  return value !== undefined && value > 0 ? value : fallback
}

function generateDynamicChapters(title: string, totalSec: number, phase = ''): ChapterItem[] {
  const safeSec = Math.max(120, totalSec)
  const part = Math.floor(safeSec / 5)
  const cleanTitle = title.replace(/^(?:watch:\s*|module\s*\d*[:\-–]?\s*)/i, '').trim()
  const phaseContext = phase ? ` (${phase.split(':')[0] ?? ''})` : ''

  return [
    { time: 0, label: `00:00 Introduction: ${cleanTitle}`, duration: formatDuration(part) },
    {
      time: part,
      label: `${formatTime(part)} Core Principles & Mental Model${phaseContext}`,
      duration: formatDuration(part),
    },
    {
      time: part * 2,
      label: `${formatTime(part * 2)} Step-by-Step Hands-On Demonstration`,
      duration: formatDuration(part),
    },
    {
      time: part * 3,
      label: `${formatTime(part * 3)} Common Edge Cases & Troubleshooting`,
      duration: formatDuration(part),
    },
    {
      time: part * 4,
      label: `${formatTime(part * 4)} Production Review & Mastery Checkpoint`,
      duration: formatDuration(safeSec - part * 4),
    },
  ]
}

function generateDynamicSegments(
  title: string,
  domain: string,
  totalSec: number,
  phase = '',
): TranscriptSegment[] {
  const safeSec = Math.max(120, totalSec)
  const part = Math.floor(safeSec / 5)
  const cleanTitle = title.replace(/^(?:watch:\s*|module\s*\d*[:\-–]?\s*)/i, '').trim()

  return [
    {
      id: 'seg-1',
      start: 0,
      end: part,
      topic: `Foundations of ${cleanTitle}`,
      text: `Welcome to this comprehensive technical session on ${cleanTitle}. We begin by establishing the mental models, architectural prerequisites, and key requirements tailored to ${domain}${phase ? ` within ${phase}` : ''}.`,
    },
    {
      id: 'seg-2',
      start: part,
      end: part * 2,
      topic: 'Core Mechanics & Technical Reference',
      text: `Let's break down the underlying mechanics. When executing procedures for ${cleanTitle}, understanding operational data flow, internal abstractions, and tool protocols ensures predictable, high-fidelity results.`,
    },
    {
      id: 'seg-3',
      start: part * 2,
      end: part * 3,
      topic: 'Practical Implementation & Execution',
      text: `Here we construct a realistic scenario step-by-step. Notice how idiomatic workflows for ${cleanTitle} enforce strict validation, clean execution steps, and defensive safeguards against failure modes.`,
    },
    {
      id: 'seg-4',
      start: part * 3,
      end: part * 4,
      topic: 'Edge Cases, Diagnostics & Hardening',
      text: `In production environments, edge cases and subtle gotchas must be accounted for. We examine failure diagnostics, exception states, and mitigation strategies when working with ${cleanTitle}.`,
    },
    {
      id: 'seg-5',
      start: part * 4,
      end: safeSec,
      topic: 'Mastery Synthesis & Review',
      text: `To wrap up, review the key takeaways and architectural decisions covered today. Test your comprehension with the diagnostic quiz questions and apply the concepts directly in your workspace.`,
    },
  ]
}

function extractPhaseNum(phase: string, title: string): number {
  const match = /Phase\s*(\d+)/i.exec(phase + ' ' + title)
  if (match?.[1]) return parseInt(match[1], 10)
  return 1
}

function getPhaseLabel(phaseNum: number): string {
  switch (phaseNum) {
    case 1:
      return 'Phase 1: Foundations & Architecture'
    case 2:
      return 'Phase 2: Core Implementation & Mechanics'
    case 3:
      return 'Phase 3: Advanced Optimization & Diagnostics'
    case 4:
      return 'Phase 4: Production Hardening & Capstone'
    default:
      return `Phase ${String(phaseNum)}`
  }
}

export function generatePhaseAwareStudyNotes(
  title: string,
  phase = '',
  domain = '',
  _itemTitle = '',
): string {
  const cleanTitle = title.replace(/^(?:watch:\s*|module\s*\d*[:\-–]?\s*)/i, '').trim()
  const pNum = extractPhaseNum(phase, title)
  const phaseLabel = getPhaseLabel(pNum)
  const context = `${cleanTitle} ${domain}`.toLowerCase()

  if (
    context.includes('hack') ||
    context.includes('cyber') ||
    context.includes('security') ||
    context.includes('pentest') ||
    context.includes('nmap') ||
    context.includes('wireshark') ||
    context.includes('metasploit') ||
    context.includes('exploit') ||
    context.includes('linux')
  ) {
    if (pNum === 1) {
      return `# ${phaseLabel} — Security Engineering Study Guide: ${cleanTitle}

## 1. Executive Overview & Foundations
In this foundational phase for **${cleanTitle}**, our objective is mastering low-level operating system controls, user permissions, and network communication standards. Establishing a rock-solid security foundation prevents subtle blindspots during active assessments.

## 2. Core Architectural Concepts
- **Linux Security Hierarchy**: Root vs unprivileged users, UID/GID inheritance, and permission masks (\`rwxr-xr-x\`).
- **Special Permissions**: SUID (\`4000\`), SGID (\`2000\`), and Sticky Bit (\`1000\`) execution semantics.
- **TCP/IP Handshake Mechanics**: SYN, SYN-ACK, ACK packet exchange sequence and TCP flag behavior.
- **Packet Telemetry**: Raw network capture dissection using Wireshark and tcpdump protocol filters.

## 3. Practical CLI Reference & Standard Procedures
\`\`\`bash
# 1. Audit files with SUID bit set owned by root
find / -perm -4000 -user root -type f 2>/dev/null

# 2. Inspect active network listening sockets and protocol ports
ss -tulpn

# 3. Capture TCP handshake packets on specific network interface
sudo tcpdump -i eth0 -nn "tcp[tcpflags] & (tcp-syn|tcp-ack) != 0" -c 20
\`\`\`

## 4. Common Antipatterns & Diagnostic Gotchas
- **Blind Assumption of Root**: Never perform assessments from unverified privileged scripts without auditing subshell calls.
- **Ignoring Egress Traffic**: Failing to check ICMP/DNS egress when ingress ports are filtered by host firewalls.

## 5. Phase 1 Mastery Verification
- [ ] Understand POSIX permission bits and locate unauthorized SUID binaries.
- [ ] Explain the TCP 3-way handshake and detect abnormal RST or FIN responses.
- [ ] Capture and isolate network packets using Wireshark/tcpdump display filters.`
    }
    if (pNum === 2) {
      return `# ${phaseLabel} — Security Engineering Study Guide: ${cleanTitle}

## 1. Executive Overview & Reconnaissance Methodology
In Phase 2 for **${cleanTitle}**, the focus shifts to active network reconnaissance, port scanning pipelines, and systematic service enumeration. High-fidelity scanning distinguishes noise from vulnerable service exposures.

## 2. Core Architectural Concepts
- **Passive OSINT vs Active Probing**: Information gathering without network contact vs direct service querying.
- **Nmap Scan Pipeline**: SYN stealth scans (\`-sS\`), service version fingerprinting (\`-sV\`), and Lua script engine (\`-sC\`).
- **Banner Grabbing Mechanics**: Interrogating service headers over raw TCP connections to determine patch levels.
- **CVE & CVSS Scoring Triage**: Categorizing common vulnerabilities and assessing exploitability metrics.

## 3. Practical CLI Reference & Standard Procedures
\`\`\`bash
# 1. High-speed SYN stealth port sweep across full 65535 ports
sudo nmap -sS -p- --min-rate 1000 -T4 10.10.10.50 -oN all_ports.txt

# 2. In-depth service version detection and vulnerability script scan
sudo nmap -sV -sC -p 22,80,443,8080 -T4 10.10.10.50 -oN targeted_services.txt

# 3. Raw banner interrogation using netcat
nc -vn 10.10.10.50 80
\`\`\`

## 4. Common Antipatterns & Diagnostic Gotchas
- **Excessive Scan Timing**: Setting \`-T5\` on lossy networks causes dropped SYN packets and false-negative closed port readings.
- **Relying Exclusively on Default Ports**: Assuming services only listen on standard ports (e.g., SSH on 2222, HTTP on 8443).

## 5. Phase 2 Mastery Verification
- [ ] Execute an optimized 2-stage Nmap reconnaissance workflow.
- [ ] Identify running service daemons and match versions against CVE vulnerability indexes.
- [ ] Interpret ICMP unreachable and TCP RST filter responses.`
    }
    if (pNum === 3) {
      return `# ${phaseLabel} — Security Engineering Study Guide: ${cleanTitle}

## 1. Executive Overview & Exploitation Mechanics
Phase 3 for **${cleanTitle}** covers tactical vulnerability exploitation, web application security (OWASP Top 10), and local privilege escalation. This phase bridges discovery with verifiable proof-of-concept testing.

## 2. Core Architectural Concepts
- **OWASP Vulnerability Vectors**: SQL Injection (SQLi), Cross-Site Scripting (XSS), IDOR, and Server-Side Request Forgery (SSRF).
- **HTTP Proxy Interception**: Inspecting and modifying raw HTTP request bodies using proxy repeaters.
- **Exploitation Framework Workflows**: Metasploit modular architecture (auxiliary, exploit, payload, post).
- **Linux Privilege Escalation**: Sudo misconfigurations (\`sudo -l\`), cronjob writable paths, and kernel exploits.

## 3. Practical CLI Reference & Standard Procedures
\`\`\`bash
# 1. Audit current user sudo capabilities without password
sudo -l

# 2. Launch Metasploit multi-handler listener for reverse TCP payload
msfconsole -q -x "use exploit/multi/handler; set PAYLOAD linux/x64/meterpreter/reverse_tcp; set LHOST 10.10.14.5; set LPORT 4444; run"

# 3. Test web parameter for SQL injection reflection using curl
curl -s "http://10.10.10.50/search.php?id=1%27%20OR%201=1--%20-" | grep -i "result"
\`\`\`

## 4. Common Antipatterns & Diagnostic Gotchas
- **Unstaged vs Staged Payload Mismatch**: Pairing a staged listener (\`meterpreter/reverse_tcp\`) with a single-stage payload (\`meterpreter_reverse_tcp\`).
- **Blind Exploit Execution**: Running public exploits without auditing target architecture, which risks crashing services.

## 5. Phase 3 Mastery Verification
- [ ] Intercept, decode, and modify HTTP headers and parameters in web requests.
- [ ] Configure and execute reverse shell listeners and verify session connectivity.
- [ ] Enumerate internal OS vectors to escalate unprivileged user access.`
    }
    return `# ${phaseLabel} — Security Engineering Study Guide: ${cleanTitle}

## 1. Executive Overview & Production Hardening
Phase 4 for **${cleanTitle}** focuses on enterprise domain security, Active Directory mechanisms, defense-in-depth, and executive remediation reporting. Hardening systems prevents exploitation cycles.

## 2. Core Architectural Concepts
- **Active Directory Architecture**: Kerberos authentication protocols (TGT, TGS), SPNs, and delegation.
- **Credential Attacks**: Kerberoasting, AS-REP roasting, and pass-the-hash lateral movement vectors.
- **Defensive Telemetry & SIEM**: Event correlation, sysmon logging, and anomaly threshold alerts.
- **Host Hardening**: Enforcing least privilege, disabling deprecated protocols (SMBv1, NTLMv1), and firewall egress controls.

## 3. Practical CLI Reference & Standard Procedures
\`\`\`bash
# 1. Query Kerberos Service Principal Names (SPNs) for roasting
impacket-GetUserSPNs domain.local/audit_user:Password123! -dc-ip 10.10.10.1 -request

# 2. Inspect authentication log anomalies and repeated brute-force attempts
sudo journalctl -u ssh.service -g "Failed password" -n 50 --no-pager

# 3. Apply defensive iptables egress policy allowing only established traffic
sudo iptables -A OUTPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
\`\`\`

## 4. Common Antipatterns & Diagnostic Gotchas
- **Ignoring Egress Controls**: Focusing 100% on perimeter ingress while allowing unrestricted outbound command-and-control beacons.
- **Unencrypted Admin Credentials**: Storing cleartext credentials in scripts or group policy preferences.

## 5. Phase 4 Mastery Verification
- [ ] Articulate Active Directory Kerberos attack vectors and mitigation controls.
- [ ] Configure centralized SIEM audit policies and alert on lateral movement.
- [ ] Author structured executive security findings with remediation roadmaps.`
  }

  if (
    context.includes('sql') ||
    context.includes('database') ||
    context.includes('data') ||
    context.includes('relational') ||
    context.includes('query')
  ) {
    if (pNum === 1) {
      return `# ${phaseLabel} — Data Architecture Study Guide: ${cleanTitle}

## 1. Executive Overview & Relational Foundations
In Phase 1 for **${cleanTitle}**, we establish normalized schema design, relational table structures, and declarative SQL query syntax. Clean relational foundations eliminate anomalous data corruption.

## 2. Core Architectural Concepts
- **Relational Integrity**: Entity keys, Primary Key constraints, and Foreign Key cascades.
- **Normalization Principles**: First (atomic values), Second (full dependency), and Third Normal Form (transitive elimination).
- **Declarative Processing Flow**: Parser execution order: \`FROM\` -> \`WHERE\` -> \`SELECT\` -> \`ORDER BY\`.
- **Three-Valued Logic**: Handling \`NULL\` comparisons with \`IS NULL\` and \`COALESCE\`.

## 3. Practical SQL Reference & Standard Queries
\`\`\`sql
-- 1. Create normalized relational table with constraints
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Declarative filtering with NULL-safe boolean evaluation
SELECT id, email, created_at
FROM users
WHERE is_active = true AND email IS NOT NULL
ORDER BY created_at DESC;
\`\`\`

## 4. Common Antipatterns & Diagnostic Gotchas
- **Using \`= NULL\` Instead of \`IS NULL\`**: In SQL, \`x = NULL\` evaluates to \`UNKNOWN\`, causing rows to be silently dropped.
- **Wildcard \`SELECT *\` in Production**: Incurs unnecessary I/O overhead and breaks schema resilience.

## 5. Phase 1 Mastery Verification
- [ ] Design normalized relational schemas enforcing referential constraints.
- [ ] Write declarative queries filtering predicates and ordering records.
- [ ] Apply safe three-valued boolean logic for nullable attributes.`
    }
    if (pNum === 2) {
      return `# ${phaseLabel} — Data Architecture Study Guide: ${cleanTitle}

## 1. Executive Overview & Relational Joins
Phase 2 for **${cleanTitle}** covers multi-table joins, relational set intersections, and aggregation pipelines. Mastering join mechanics prevents destructive row fan-out and inaccurate analytics.

## 2. Core Architectural Concepts
- **Join Algebra**: \`INNER JOIN\` (intersection), \`LEFT JOIN\` (preserves left entities), and \`FULL OUTER JOIN\`.
- **Data Aggregation**: \`GROUP BY\` grouping sets and aggregate functions (\`COUNT\`, \`SUM\`, \`AVG\`, \`MIN\`, \`MAX\`).
- **Filtering Boundaries**: \`WHERE\` (row-level predicate before grouping) vs \`HAVING\` (group aggregate filter).
- **Fan-Out Prevention**: Eliminating duplicate row generation when joining across one-to-many relationships.

## 3. Practical SQL Reference & Standard Queries
\`\`\`sql
-- 1. Aggregating order metrics across multi-table relationships
SELECT 
  c.id AS customer_id,
  c.name AS customer_name,
  COUNT(o.id) AS total_orders,
  COALESCE(SUM(o.total_amount), 0.00) AS lifetime_value
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id, c.name
HAVING COUNT(o.id) > 2
ORDER BY lifetime_value DESC;
\`\`\`

## 4. Common Antipatterns & Diagnostic Gotchas
- **Accidental Cartesian Products**: Omitting join conditions or joining on non-unique columns multiplies rows exponentially.
- **Filtering Left-Joined Columns in \`WHERE\`**: Placing left-table filters in the \`WHERE\` clause converts an outer join into an inner join.

## 5. Phase 2 Mastery Verification
- [ ] Combine multi-table entities using appropriate join semantics.
- [ ] Aggregate dimensional groupings and apply \`HAVING\` filters.
- [ ] Identify and prevent relational fan-out in analytical queries.`
    }
    if (pNum === 3) {
      return `# ${phaseLabel} — Data Architecture Study Guide: ${cleanTitle}

## 1. Executive Overview & Advanced Analytical SQL
Phase 3 for **${cleanTitle}** introduces Common Table Expressions (CTEs), recursive queries, and analytical window functions. Window functions allow deep row-to-row calculations without collapsing row cardinality.

## 2. Core Architectural Concepts
- **Common Table Expressions**: Modular query design using \`WITH\` clauses and recursive graph traversal.
- **Window Functions**: Calculating running totals, moving averages, and ranks across \`OVER (PARTITION BY ... ORDER BY ...)\`.
- **Ranking Functions**: \`ROW_NUMBER()\` (strict sequence), \`RANK()\` (ties skip values), \`DENSE_RANK()\` (ties preserve sequence).
- **Lead / Lag Offsets**: Comparing current rows against previous or subsequent chronological states.

## 3. Practical SQL Reference & Standard Queries
\`\`\`sql
-- 1. CTE with Analytical Window Ranking and Offset Deltas
WITH monthly_sales AS (
  SELECT 
    product_category,
    DATE_TRUNC('month', transaction_date) AS sales_month,
    SUM(amount) AS revenue
  FROM transactions
  GROUP BY product_category, DATE_TRUNC('month', transaction_date)
)
SELECT 
  product_category,
  sales_month,
  revenue,
  LAG(revenue) OVER (PARTITION BY product_category ORDER BY sales_month) AS prev_month_rev,
  ROW_NUMBER() OVER (PARTITION BY product_category ORDER BY revenue DESC) AS rank_in_category
FROM monthly_sales;
\`\`\`

## 4. Common Antipatterns & Diagnostic Gotchas
- **Window Clause Placement**: Window functions cannot be placed directly inside \`WHERE\` or \`HAVING\` clauses; wrap them inside CTEs or subqueries.
- **Default Frame Underestimation**: Omitting explicit frames in \`OVER (ORDER BY ...)\` defaults to \`RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW\`.

## 5. Phase 3 Mastery Verification
- [ ] Author modular multi-stage CTE pipelines.
- [ ] Apply partition-scoped analytical window functions and row offsets.
- [ ] Solve complex ranking and trend-analysis requirements in single queries.`
    }
    return `# ${phaseLabel} — Data Architecture Study Guide: ${cleanTitle}

## 1. Executive Overview & Query Optimization
Phase 4 for **${cleanTitle}** covers query execution plan profiling, B-Tree indexing strategies, cost estimation, and production database tuning. Tuning prevents query degradation at scale.

## 2. Core Architectural Concepts
- **Query Planner Profiling**: Interpreting \`EXPLAIN ANALYZE\` execution trees, startup costs, and loop iterations.
- **B-Tree Indexing**: Single column vs composite index column ordering (equality first, range second).
- **Index Scan Mechanics**: Sequential Scans vs Index Scans vs Bitmap Heap Scans.
- **SARGable Predicates**: Ensuring expressions in \`WHERE\` clauses allow index utilization without function calls on indexed columns.

## 3. Practical SQL Reference & Standard Queries
\`\`\`sql
-- 1. Profile execution plan with actual runtime timings and memory buffers
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT customer_id, order_date, total_amount
FROM orders
WHERE status = 'COMPLETED' AND order_date >= '2025-01-01';

-- 2. Create covering composite index supporting query predicate
CREATE INDEX CONCURRENTLY idx_orders_status_date
ON orders (status, order_date)
INCLUDE (customer_id, total_amount);
\`\`\`

## 4. Common Antipatterns & Diagnostic Gotchas
- **Non-SARGable Predicates**: Writing \`WHERE DATE(created_at) = '2025-01-01'\` bypasses indexes on \`created_at\`. Use range intervals instead.
- **Over-Indexing Tables**: Every additional index introduces write overhead on \`INSERT\`, \`UPDATE\`, and \`DELETE\` operations.

## 5. Phase 4 Mastery Verification
- [ ] Profile and interpret \`EXPLAIN ANALYZE\` query plans.
- [ ] Design covering indexes based on access patterns and selectivity.
- [ ] Refactor slow queries into SARGable, index-accelerated pipelines.`
  }

  if (
    context.includes('code') ||
    context.includes('programming') ||
    context.includes('web') ||
    context.includes('react') ||
    context.includes('javascript') ||
    context.includes('python') ||
    context.includes('node')
  ) {
    if (pNum === 1) {
      return `# ${phaseLabel} — Software Engineering Study Guide: ${cleanTitle}

## 1. Executive Overview & Architectural Foundations
Phase 1 for **${cleanTitle}** focuses on syntax architecture, type systems, pure functional separation, and deterministic control flow. Establishing strict conventions prevents technical debt.

## 2. Core Architectural Concepts
- **Predictable Control Flow**: Pure functions, immutability, and deterministic state transitions.
- **Type Safety & Contracts**: Compile-time typing, interfaces, and boundary type guards.
- **Modular Project Structure**: Clear separation between core domain logic and presentation layers.
- **Runtime Environment Configuration**: Toolchain orchestration, package dependencies, and linting standards.

## 3. Practical Code Reference & Standard Patterns
\`\`\`typescript
// 1. Immutable domain model with strict type invariants
export interface UserProfile {
  readonly id: string
  readonly email: string
  readonly isActive: boolean
}

// 2. Pure validator function with deterministic boolean return
export function isValidEmail(email: string): boolean {
  if (!email || email.length > 254) return false
  return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)
}
\`\`\`

## 4. Common Antipatterns & Diagnostic Gotchas
- **Global Mutable State**: Relying on module-level variables leads to race conditions and brittle tests.
- **Ignoring Type Boundaries**: Casting with \`as any\` bypasses compiler protections and causes runtime crashes.

## 5. Phase 1 Mastery Verification
- [ ] Write pure functions with zero unexpected side effects.
- [ ] Implement strict interfaces and compile-time type validations.
- [ ] Structure modular directory architectures following separation of concerns.`
    }
    if (pNum === 2) {
      return `# ${phaseLabel} — Software Engineering Study Guide: ${cleanTitle}

## 1. Executive Overview & Component Mechanics
Phase 2 for **${cleanTitle}** transitions from syntax to object modeling, component architecture, state management, and defensive error propagation.

## 2. Core Architectural Concepts
- **Encapsulation & Interfaces**: Repository patterns, domain services, and dependency injection.
- **State Flow**: Unidirectional data flow, predictable reducer patterns, and atomic updates.
- **Structured Error Handling**: Custom domain exception classes and typed error boundaries.
- **Lifecycle Management**: Resource initialization, cancellation tokens, and cleanup teardown.

## 3. Practical Code Reference & Standard Patterns
\`\`\`typescript
// 1. Structured custom error hierarchy
export class ValidationError extends Error {
  constructor(message: string, public readonly field: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

// 2. Repository contract isolating persistence details
export interface UserRepository {
  findById(id: string): Promise<UserProfile | null>
  save(user: UserProfile): Promise<void>
}
\`\`\`

## 4. Common Antipatterns & Diagnostic Gotchas
- **Swallowing Exceptions**: Catching errors without logging or rethrowing leaves applications in corrupted states.
- **Tight Coupling**: Hardcoding external dependencies directly inside core business algorithms.

## 5. Phase 2 Mastery Verification
- [ ] Implement encapsulated classes/components adhering to single responsibility.
- [ ] Manage component lifecycle states and prevent dangling listeners.
- [ ] Structure custom error hierarchies and boundary recovery mechanisms.`
    }
    if (pNum === 3) {
      return `# ${phaseLabel} — Software Engineering Study Guide: ${cleanTitle}

## 1. Executive Overview & Asynchronous Systems
Phase 3 for **${cleanTitle}** tackles asynchronous runtime pipelines, concurrency control, performance profiling, and memory leak mitigation.

## 2. Core Architectural Concepts
- **Runtime Event Loops**: Microtask queues, macrotasks, and non-blocking I/O scheduling.
- **Concurrency Management**: Rate limiting, connection pooling, and \`Promise.allSettled\` orchestration.
- **Memory Profiling**: Identifying heap growth, uncollected closures, and detached DOM nodes.
- **Algorithmic Complexity**: Analyzing time and space complexity (Big-O) on core execution paths.

## 3. Practical Code Reference & Standard Patterns
\`\`\`typescript
// 1. Concurrency-limited batch processing with graceful failure tolerance
export async function batchProcess<T, R>(
  items: T[],
  batchSize: number,
  task: (item: T) => Promise<R>
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = []
  for (let i = 0; i < items.length; i += batchSize) {
    const chunk = items.slice(i, i + batchSize)
    const batchResults = await Promise.allSettled(chunk.map(task))
    results.push(...batchResults)
  }
  return results
}
\`\`\`

## 4. Common Antipatterns & Diagnostic Gotchas
- **Unbounded Concurrency**: Spawning thousands of parallel network requests exhausts file descriptors and crashes runtimes.
- **Dangling Timers**: Forgetting to clear \`setInterval\` handles creates persistent memory leaks in long-running processes.

## 5. Phase 3 Mastery Verification
- [ ] Orchestrate asynchronous workloads with bounded concurrency pools.
- [ ] Profile memory heap snapshots and eliminate retained closures.
- [ ] Optimize critical loop algorithms to achieve linear or sub-linear Big-O complexity.`
    }
    return `# ${phaseLabel} — Software Engineering Study Guide: ${cleanTitle}

## 1. Executive Overview & Production Architecture
Phase 4 for **${cleanTitle}** covers production hardening, automated testing suites, CI/CD verification, observability telemetry, and deployment resilience.

## 2. Core Architectural Concepts
- **Automated Verification**: Unit tests for edge cases, integration contracts, and synthetic end-to-end tests.
- **Defensive Engineering**: Input sanitization, rate limiting, and graceful degradation during network partitions.
- **Telemetry & Monitoring**: Structured JSON logging, distributed tracing, and health check endpoints.
- **Zero-Downtime Deployment**: Blue-green strategies, database migration sequencing, and automated rollback triggers.

## 3. Practical Code Reference & Standard Patterns
\`\`\`typescript
// 1. Health check telemetry endpoint with subsystem readiness probes
export async function getHealthStatus(db: { ping(): Promise<boolean> }) {
  const dbOk = await db.ping().catch(() => false)
  return {
    status: dbOk ? 'HEALTHY' : 'DEGRADED',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    checks: { database: dbOk ? 'UP' : 'DOWN' },
  }
}
\`\`\`

## 4. Common Antipatterns & Diagnostic Gotchas
- **Testing Only the Happy Path**: Failing to test boundary values, timeout scenarios, and network disconnects.
- **Unversioned Breaking Changes**: Modifying API contracts without semantic versioning or deprecation grace periods.

## 5. Phase 4 Mastery Verification
- [ ] Author automated regression test suites covering failure paths.
- [ ] Implement structured health check telemetry and graceful shutdown signals.
- [ ] Execute zero-downtime database and code deployment procedures.`
  }

  // General Domain Fallback
  return `# ${phaseLabel} — Structured Study Guide: ${cleanTitle}

## 1. Executive Overview & Pedagogical Scope
Welcome to **${phaseLabel}** for **${cleanTitle}**. This study guide provides technical mental models, standard operating conventions, and verified procedures for mastering this module.

## 2. Core Architectural Concepts & Specifications
- **Operating Foundations**: Key principles, terminology, and environmental prerequisites governing ${cleanTitle}.
- **Execution Protocols**: Step-by-step methodologies, standard conventions, and quality benchmarks.
- **Diagnostic Framework**: Root cause identification, isolating variables, and validating output against specifications.

## 3. Step-by-Step Practical Procedures
1. **Initialize & Validate Prerequisites**: Ensure operating requirements and configuration parameters are verified.
2. **Execute Primary Workflow**: Implement core tasks sequentially, verifying boundary invariants at each stage.
3. **Inspect Output & Run Diagnostics**: Compare outcomes against benchmark tolerances and document findings.

## 4. Common Antipatterns to Avoid
- Skipping baseline prerequisite verification before commencing complex procedures.
- Overcomplicating execution; prioritize clarity, correctness, and repeatability.
- Neglecting to record diagnostic metrics when encountering unexpected variances.

## 5. Mastery Self-Check & Verification
- [ ] Confidently define and articulate the core concepts of ${cleanTitle} from memory.
- [ ] Execute standard challenge procedures without relying on external assistance.
- [ ] Diagnose common operational edge cases and verify results against expected outcomes.`
}

function generatePhaseAwareLab(
  title: string,
  phase = '',
  domain = '',
  _itemTitle = '',
): LabDetails {
  const cleanTitle = title.replace(/^(?:watch:\s*|module\s*\d*[:\-–]?\s*)/i, '').trim()
  const pNum = extractPhaseNum(phase, title)
  const phaseLabel = getPhaseLabel(pNum)
  const context = `${cleanTitle} ${domain}`.toLowerCase()

  if (
    context.includes('hack') ||
    context.includes('cyber') ||
    context.includes('security') ||
    context.includes('pentest') ||
    context.includes('nmap') ||
    context.includes('wireshark') ||
    context.includes('metasploit') ||
    context.includes('exploit') ||
    context.includes('linux')
  ) {
    const cyberPlatforms: LabPlatformLink[] = [
      {
        name: 'TryHackMe',
        url: 'https://tryhackme.com',
        description:
          'Hands-on browser-based cybersecurity labs, guided rooms, and live target machines.',
        badge: 'Live Target VM',
        domainCategory: 'Offensive & Defensive',
      },
      {
        name: 'Hack The Box Academy',
        url: 'https://academy.hackthebox.com',
        description:
          'Step-by-step modular penetration testing modules with in-browser interactive PwnBox instances.',
        badge: 'Interactive Range',
        domainCategory: 'Cyber Ranges',
      },
      {
        name: 'OverTheWire Bandit',
        url: 'https://overthewire.org/wargames/bandit/',
        description:
          'Live SSH wargames designed to master Linux commands, permissions, and security mechanics.',
        badge: 'Linux Wargame',
        domainCategory: 'Foundational CLI',
      },
      {
        name: 'PortSwigger Web Security Academy',
        url: 'https://portswigger.net/web-security',
        description:
          'Free interactive web vulnerability labs created by the authors of Burp Suite.',
        badge: 'OWASP Top 10',
        domainCategory: 'Web Exploitation',
      },
      {
        name: 'GTFOBins / Privilege Escalation',
        url: 'https://gtfobins.github.io',
        description:
          'Curated list of Unix binaries used to bypass local security restrictions and elevate privileges.',
        badge: 'Privilege Escalation',
        domainCategory: 'System Hardening',
      },
    ]

    if (pNum === 1) {
      return {
        title: `${phaseLabel} Interactive Lab: Linux Security & Packet Analysis`,
        scenario: `In this simulated sandbox, audit host security permissions, inspect listening network sockets, and analyze raw network traffic to detect suspicious protocol anomalies.`,
        phaseLabel,
        directLaunchUrl: 'https://overthewire.org/wargames/bandit/',
        externalPlatforms: cyberPlatforms,
        steps: [
          {
            stepNumber: 1,
            instruction:
              'Audit file permissions across the target host to locate unapproved SUID root binaries.',
            commandSnippet:
              'find / -perm -4000 -user root -type f 2>/dev/null | grep -E "/usr/bin|/opt"',
          },
          {
            stepNumber: 2,
            instruction:
              'Inspect active network socket bindings to identify open listening ports and service daemons.',
            commandSnippet: 'ss -tulpn | grep LISTEN',
          },
          {
            stepNumber: 3,
            instruction:
              'Capture and filter 20 live TCP handshake packets to verify three-way connection establishment.',
            commandSnippet:
              'sudo tcpdump -i eth0 -nn "tcp[tcpflags] & (tcp-syn|tcp-ack) != 0" -c 20',
          },
          {
            stepNumber: 4,
            instruction: 'Verify POSIX permission mask hardening on critical configuration files.',
            commandSnippet: 'ls -la /etc/passwd /etc/shadow /etc/sudoers',
          },
        ],
        verificationChecklist: [
          'Identified all SUID binaries and verified no unauthorized execution vectors exist.',
          'Documented all active listening ports and mapped them to verified service daemons.',
          'Captured and dissected TCP SYN, SYN-ACK, and ACK packets with zero frame corruption.',
        ],
      }
    }
    if (pNum === 2) {
      return {
        title: `${phaseLabel} Interactive Lab: Active Reconnaissance & Port Scanning`,
        scenario: `Execute a systematic 2-stage reconnaissance workflow against a target host in our isolated cyber range: first identify open ports, then interrogate running services for vulnerable versions.`,
        phaseLabel,
        directLaunchUrl: 'https://tryhackme.com',
        externalPlatforms: cyberPlatforms,
        steps: [
          {
            stepNumber: 1,
            instruction:
              'Run a high-speed SYN stealth sweep across all 65535 ports to find open target sockets.',
            commandSnippet: 'sudo nmap -sS -p- --min-rate 1000 -T4 10.10.10.50 -oN open_ports.nmap',
          },
          {
            stepNumber: 2,
            instruction:
              'Perform detailed service version detection and default script audits on open ports.',
            commandSnippet: 'sudo nmap -sV -sC -p 22,80,443,8080 -T4 10.10.10.50 -oN services.nmap',
          },
          {
            stepNumber: 3,
            instruction: 'Probe HTTP service banners and response headers using netcat or curl.',
            commandSnippet: 'curl -I http://10.10.10.50:8080',
          },
          {
            stepNumber: 4,
            instruction:
              'Correlate detected service versions against national CVE vulnerability databases.',
            commandSnippet: 'searchsploit --nmap services.nmap',
          },
        ],
        verificationChecklist: [
          'Completed full-port scan and accurately enumerated all open TCP services.',
          'Fingerprinted running service daemon versions with high confidence.',
          'Correlated discovered software versions with documented CVE vulnerabilities.',
        ],
      }
    }
    if (pNum === 3) {
      return {
        title: `${phaseLabel} Interactive Lab: Vulnerability Exploitation & Privilege Escalation`,
        scenario: `Investigate a web vulnerability in an isolated test application, capture an interactive shell payload, and conduct local privilege escalation enumeration.`,
        phaseLabel,
        directLaunchUrl: 'https://portswigger.net/web-security',
        externalPlatforms: cyberPlatforms,
        steps: [
          {
            stepNumber: 1,
            instruction:
              'Intercept and test target HTTP endpoints for input validation bypass and SQL injection reflection.',
            commandSnippet:
              "curl -s 'http://10.10.10.50/api/search?q=test%27%20UNION%20SELECT%201,version(),3--%20-'",
          },
          {
            stepNumber: 2,
            instruction:
              'Configure a Metasploit multi-handler listener for an incoming reverse shell session.',
            commandSnippet:
              'msfconsole -q -x "use exploit/multi/handler; set PAYLOAD linux/x64/meterpreter/reverse_tcp; set LPORT 4444; run"',
          },
          {
            stepNumber: 3,
            instruction:
              'Enumerate current user sudo permissions without entering credentials to find escalation paths.',
            commandSnippet: 'sudo -l',
          },
          {
            stepNumber: 4,
            instruction:
              'Inspect cron job files and world-writable scripts for unauthorized command execution hooks.',
            commandSnippet: 'cat /etc/crontab && ls -la /etc/cron.*',
          },
        ],
        verificationChecklist: [
          'Successfully tested input parameters and identified SQL injection payload reflection.',
          'Established multi-handler reverse connection listener with verified network binding.',
          'Audited sudo privileges and identified actionable privilege escalation vectors.',
        ],
      }
    }
    return {
      title: `${phaseLabel} Interactive Lab: Active Directory Hardening & Defense-in-Depth`,
      scenario: `Simulate enterprise domain attacks in our laboratory, harvest Kerberos service tickets for offline analysis, inspect SIEM audit logs, and configure defensive host firewalls.`,
      phaseLabel,
      directLaunchUrl: 'https://academy.hackthebox.com',
      externalPlatforms: cyberPlatforms,
      steps: [
        {
          stepNumber: 1,
          instruction:
            'Query Active Directory domain controller for Kerberos Service Principal Names (SPNs).',
          commandSnippet:
            'impacket-GetUserSPNs domain.local/lab_user:Pass123! -dc-ip 10.10.10.1 -request -outputfile spns.txt',
        },
        {
          stepNumber: 2,
          instruction:
            'Inspect system authentication logs for unauthorized lateral movement and failed login spikes.',
          commandSnippet: 'journalctl -u ssh.service -g "Failed password" -n 25 --no-pager',
        },
        {
          stepNumber: 3,
          instruction:
            'Implement defensive iptables firewall rules to restrict outbound command-and-control beacons.',
          commandSnippet:
            'sudo iptables -A OUTPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT',
        },
        {
          stepNumber: 4,
          instruction:
            'Generate a structured Markdown incident remediation report detailing findings and fixes.',
          commandSnippet:
            'echo "# Security Audit Report\n- Scope: Internal Domain\n- Status: Remediated" > audit_report.md',
        },
      ],
      verificationChecklist: [
        'Audited domain accounts with exposed Kerberos SPNs and recommended AES-256 enforcement.',
        'Correlated failed authentication events in audit telemetry logs.',
        'Configured egress filtering rules and authored structured executive findings.',
      ],
    }
  }

  if (
    context.includes('sql') ||
    context.includes('database') ||
    context.includes('data') ||
    context.includes('relational') ||
    context.includes('query')
  ) {
    const dbPlatforms: LabPlatformLink[] = [
      {
        name: 'SQLZoo',
        url: 'https://sqlzoo.net',
        description:
          'Interactive step-by-step SQL tutorials with live query execution and schema sandboxes in browser.',
        badge: 'Interactive SQL',
        domainCategory: 'Relational DB',
      },
      {
        name: 'DB Fiddle',
        url: 'https://www.db-fiddle.com',
        description:
          'Multi-engine online SQL playground supporting PostgreSQL, MySQL, and SQLite with execution plans.',
        badge: 'Multi-Engine',
        domainCategory: 'Schema & Queries',
      },
      {
        name: 'LeetCode Database',
        url: 'https://leetcode.com/problemset/database/',
        description:
          'Curated collection of realistic SQL problems focusing on joins, aggregates, and window functions.',
        badge: 'Algorithm Benchmarks',
        domainCategory: 'Query Optimization',
      },
      {
        name: 'Crunchy Data Postgres Tutorials',
        url: 'https://www.crunchydata.com/developers/tutorials',
        description:
          'Interactive Postgres tutorials with live browser terminals and EXPLAIN ANALYZE tooling.',
        badge: 'Postgres Terminal',
        domainCategory: 'Query Profiling',
      },
    ]

    if (pNum === 1) {
      return {
        title: `${phaseLabel} Interactive Lab: Normalized Schema Design & Core Queries`,
        scenario: `Create a normalized relational schema with primary and foreign key constraints, populate initial seed data, and write declarative queries using safe boolean logic.`,
        phaseLabel,
        directLaunchUrl: 'https://sqlzoo.net',
        externalPlatforms: dbPlatforms,
        steps: [
          {
            stepNumber: 1,
            instruction:
              'Create normalized users and orders tables with primary key and foreign key cascade rules.',
            commandSnippet: `CREATE TABLE users (id UUID PRIMARY KEY, email TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ DEFAULT NOW());`,
          },
          {
            stepNumber: 2,
            instruction:
              'Insert sample test records into the normalized schema verifying constraint validation.',
            commandSnippet: `INSERT INTO users (id, email) VALUES (gen_random_uuid(), 'alice@lumora.edu'), (gen_random_uuid(), 'bob@lumora.edu');`,
          },
          {
            stepNumber: 3,
            instruction:
              'Author declarative query filtering active records with NULL-safe predicates.',
            commandSnippet: `SELECT id, email FROM users WHERE email IS NOT NULL ORDER BY created_at DESC;`,
          },
        ],
        verificationChecklist: [
          'Relational tables successfully created with strict unique and referential constraints.',
          'Declarative query filters execute correctly and handle NULL checks safely.',
          'Schema conforms to 3NF normalization guidelines.',
        ],
      }
    }
    if (pNum === 2) {
      return {
        title: `${phaseLabel} Interactive Lab: Multi-Table Joins & Group Aggregation`,
        scenario: `Build an analytical query combining customer and order tables using multi-table joins, calculate total revenue per customer with GROUP BY, and prevent duplicate row fan-outs.`,
        phaseLabel,
        directLaunchUrl: 'https://www.db-fiddle.com',
        externalPlatforms: dbPlatforms,
        steps: [
          {
            stepNumber: 1,
            instruction:
              'Execute multi-table join preserving customers even if they have zero orders.',
            commandSnippet: `SELECT c.name, o.id AS order_id, o.amount FROM customers c LEFT JOIN orders o ON o.customer_id = c.id;`,
          },
          {
            stepNumber: 2,
            instruction:
              'Group order data by customer and aggregate total lifetime spend using SUM and COALESCE.',
            commandSnippet: `SELECT c.id, c.name, COALESCE(SUM(o.amount), 0) AS total_spent FROM customers c LEFT JOIN orders o ON o.customer_id = c.id GROUP BY c.id, c.name;`,
          },
          {
            stepNumber: 3,
            instruction:
              'Apply HAVING filter to isolate high-value customers with lifetime spend exceeding $1,000.',
            commandSnippet: `SELECT c.name, SUM(o.amount) FROM customers c JOIN orders o ON o.customer_id = c.id GROUP BY c.name HAVING SUM(o.amount) > 1000;`,
          },
        ],
        verificationChecklist: [
          'Constructed appropriate LEFT JOIN without Cartesian row explosion.',
          'Aggregated grouping metrics correctly using GROUP BY and HAVING clauses.',
          'Verified handling of customers with zero associated orders.',
        ],
      }
    }
    if (pNum === 3) {
      return {
        title: `${phaseLabel} Interactive Lab: Analytical Window Functions & CTEs`,
        scenario: `Author a modular Common Table Expression pipeline using analytical window functions (ROW_NUMBER, LAG) to compute monthly growth rates and top-performing categories.`,
        phaseLabel,
        directLaunchUrl: 'https://leetcode.com/problemset/database/',
        externalPlatforms: dbPlatforms,
        steps: [
          {
            stepNumber: 1,
            instruction:
              'Construct a CTE summarizing sales totals partitioned by category and calendar month.',
            commandSnippet: `WITH monthly AS (SELECT category, DATE_TRUNC('month', order_date) AS m, SUM(amount) AS rev FROM sales GROUP BY category, m) SELECT * FROM monthly;`,
          },
          {
            stepNumber: 2,
            instruction:
              'Apply analytical window ranking (ROW_NUMBER) to identify the top 3 revenue months per category.',
            commandSnippet: `SELECT category, m, rev, ROW_NUMBER() OVER (PARTITION BY category ORDER BY rev DESC) as rank FROM monthly;`,
          },
          {
            stepNumber: 3,
            instruction:
              'Use LAG window offset to calculate month-over-month revenue delta for each product category.',
            commandSnippet: `SELECT category, m, rev, rev - LAG(rev) OVER (PARTITION BY category ORDER BY m) as mom_growth FROM monthly;`,
          },
        ],
        verificationChecklist: [
          'Modular CTE executes cleanly without nested subquery overhead.',
          'Window partitions accurately segment calculations by category.',
          'LAG window offset returns valid chronological growth deltas.',
        ],
      }
    }
    return {
      title: `${phaseLabel} Interactive Lab: Query Execution Profiling & Indexing`,
      scenario: `Profile a slow query on a multi-million-row dataset using EXPLAIN ANALYZE, design a covering B-Tree index, and demonstrate query latency reduction.`,
      phaseLabel,
      directLaunchUrl: 'https://www.crunchydata.com/developers/tutorials',
      externalPlatforms: dbPlatforms,
      steps: [
        {
          stepNumber: 1,
          instruction:
            'Profile the unindexed baseline query plan using EXPLAIN ANALYZE to identify sequential scans.',
          commandSnippet: `EXPLAIN (ANALYZE, BUFFERS) SELECT customer_id, order_date FROM orders WHERE status = 'COMPLETED' AND order_date >= '2025-01-01';`,
        },
        {
          stepNumber: 2,
          instruction:
            'Design and create a covering composite B-Tree index supporting status and date predicates.',
          commandSnippet: `CREATE INDEX CONCURRENTLY idx_orders_status_date ON orders (status, order_date) INCLUDE (customer_id);`,
        },
        {
          stepNumber: 3,
          instruction:
            'Re-profile the query plan to verify conversion from Sequential Scan to Index Only Scan.',
          commandSnippet: `EXPLAIN (ANALYZE, BUFFERS) SELECT customer_id, order_date FROM orders WHERE status = 'COMPLETED' AND order_date >= '2025-01-01';`,
        },
      ],
      verificationChecklist: [
        'Identified high-cost Sequential Scans in execution profiling output.',
        'Constructed covering index with optimal composite column ordering.',
        'Verified significant reduction in query execution cost and buffer reads.',
      ],
    }
  }

  // General Domain / Coding / Software Engineering Fallback Lab
  const generalPlatforms: LabPlatformLink[] = [
    {
      name: 'StackBlitz',
      url: 'https://stackblitz.com',
      description:
        'Instant fullstack development environment powered by WebContainers running directly in browser.',
      badge: 'In-Browser Dev',
      domainCategory: 'Fullstack Dev',
    },
    {
      name: 'CodeSandbox',
      url: 'https://codesandbox.io',
      description:
        'Cloud prototyping and collaborative coding workspace with live runtime preview.',
      badge: 'Cloud Sandbox',
      domainCategory: 'Interactive Workspace',
    },
    {
      name: 'Google Colab',
      url: 'https://colab.research.google.com',
      description:
        'Interactive cloud Jupyter notebook environment with free GPU/TPU acceleration and Python execution.',
      badge: 'Cloud Jupyter',
      domainCategory: 'Python & Data',
    },
    {
      name: 'Killercoda',
      url: 'https://killercoda.com',
      description:
        'Free interactive Linux, DevOps, Docker, and Kubernetes environments running directly in your browser.',
      badge: 'Interactive Shell',
      domainCategory: 'DevOps & Systems',
    },
  ]

  return {
    title: `${phaseLabel} Interactive Lab: ${cleanTitle}`,
    scenario: `Complete this practical engineering workbench exercise for ${cleanTitle}. Follow the step-by-step instructions and verify each checkpoint.`,
    phaseLabel,
    directLaunchUrl: 'https://stackblitz.com',
    externalPlatforms: generalPlatforms,
    steps: [
      {
        stepNumber: 1,
        instruction: `Initialize project environment and configure runtime parameters for ${cleanTitle}.`,
        commandSnippet: `git status && npm run test -- --grep="${cleanTitle.slice(0, 15)}"`,
      },
      {
        stepNumber: 2,
        instruction: `Implement core functionality and verify deterministic output on test datasets.`,
        commandSnippet: `npm run lint && npm run build`,
      },
      {
        stepNumber: 3,
        instruction: `Run diagnostic test suite and measure execution benchmarks against specifications.`,
        commandSnippet: `npm run test:coverage`,
      },
    ],
    verificationChecklist: [
      `Environment initialized and all dependencies validated for ${cleanTitle}.`,
      `Core workflows execute without syntax errors or unexpected exceptions.`,
      `Verified all test suites pass with full compliance to phase specifications.`,
    ],
  }
}

function generateDynamicQuiz(title: string, phase = '', domain = ''): QuizQuestion[] {
  const cleanTitle = title.replace(/^(?:watch:\s*|module\s*\d*[:\-–]?\s*)/i, '').trim()
  const pNum = extractPhaseNum(phase, title)
  const phaseLabel = getPhaseLabel(pNum)
  const context = `${cleanTitle} ${domain}`.toLowerCase()

  if (
    context.includes('hack') ||
    context.includes('cyber') ||
    context.includes('security') ||
    context.includes('pentest') ||
    context.includes('nmap') ||
    context.includes('wireshark') ||
    context.includes('metasploit') ||
    context.includes('exploit') ||
    context.includes('linux')
  ) {
    if (pNum === 1) {
      return [
        {
          id: 'q1',
          question: `In Linux security architecture, what capability does the SUID (Set Owner User ID) bit grant when placed on an executable binary?`,
          options: [
            "It executes the binary with the file owner's permissions rather than the invoking user's permissions.",
            'It encrypts the binary on disk so non-root users cannot read the source code.',
            'It forces the binary to run exclusively inside an isolated rootless container sandbox.',
            'It deletes the binary immediately after the process exits to prevent forensic analysis.',
          ],
          correctIndex: 0,
          explanation: `When a binary has SUID set and is owned by root, unprivileged users who run it gain elevated root capabilities for the duration of process execution.`,
        },
        {
          id: 'q2',
          question: `During a standard TCP connection handshake, which packet exchange sequence must succeed before application data transfer can begin?`,
          options: [
            'Client sends SYN, server returns SYN-ACK, client acknowledges with ACK.',
            'Client sends ACK, server responds with FIN, client sends RST.',
            'Server initiates with SYN-ACK, client accepts with FIN, server confirms with SYN.',
            'Both client and server broadcast UDP datagrams concurrently on port 0.',
          ],
          correctIndex: 0,
          explanation: `The 3-way handshake begins with client SYN, followed by server SYN-ACK acknowledging the sequence number, and completes with client ACK.`,
        },
        {
          id: 'q3',
          question: `When inspecting live network traffic in tcpdump or Wireshark, which display filter expression isolates only TCP SYN packets without ACK?`,
          options: [
            'tcp.flags.syn == 1 && tcp.flags.ack == 0',
            'ip.proto == "UDP" || tcp.port == 80',
            'frame.len > 1500 && icmp.type == 8',
            'http.request.method == "POST"',
          ],
          correctIndex: 0,
          explanation: `Initial handshake requests carry SYN=1 and ACK=0, which uniquely identifies newly attempted TCP sessions.`,
        },
        {
          id: 'q4',
          question: `What is the operational purpose of file permissions mask 0750 (rwxr-x---) on sensitive administrative tools?`,
          options: [
            'Owner has full read/write/execute rights, group members have read/execute rights, and others have zero permissions.',
            'All network users across the local subnet have unrestricted administrative read and write access.',
            'The file is permanently immutable and cannot be executed by any user, including root.',
            'Guest users can modify configuration parameters but cannot view logged event outputs.',
          ],
          correctIndex: 0,
          explanation: `0750 restricts execution strictly to the owner and authorized group members, preventing unprivileged others from executing the binary.`,
        },
      ]
    }
    if (pNum === 2) {
      return [
        {
          id: 'q1',
          question: `In Nmap port scanning, what is the key mechanical difference between a SYN stealth scan (-sS) and a full TCP Connect scan (-sT)?`,
          options: [
            '-sS sends a SYN and tears down half-open connections with RST before completing the 3-way handshake; -sT completes full OS connections.',
            '-sS can only scan UDP ports whereas -sT works exclusively on ICMP ping sweeps.',
            '-sT is completely invisible to target intrusion detection systems and stateful firewalls.',
            '-sS requires target root credentials to be entered into the scanner CLI before execution.',
          ],
          correctIndex: 0,
          explanation: `SYN stealth scanning never completes the 3-way handshake, resetting half-open connections to avoid application-layer logging.`,
        },
        {
          id: 'q2',
          question: `When Nmap reports a scanned port state as "filtered", what does this diagnostic status indicate?`,
          options: [
            'A firewall, router, or packet filter is dropping scan packets, preventing Nmap from determining if the port is open or closed.',
            'The target daemon responded with a TCP RST packet indicating the service is actively listening.',
            'The target host is powered off or disconnected from the local Ethernet switch.',
            'The target port is running an unencrypted Telnet service requiring password authentication.',
          ],
          correctIndex: 0,
          explanation: `Filtered status means probe packets were dropped or blocked by firewall rules without receiving any SYN-ACK or RST response.`,
        },
        {
          id: 'q3',
          question: `Why is Nmap's service version detection flag (-sV) vital during vulnerability assessment?`,
          options: [
            'It queries service banners and protocol responses to identify the exact application daemon name and patch version.',
            'It automatically brute-forces administrative passwords across all open ports in parallel.',
            'It rewrites the target system kernel to bypass host firewall rules.',
            'It disables TLS encryption across the entire local area network.',
          ],
          correctIndex: 0,
          explanation: `Service version detection identifies specific daemon releases, allowing security professionals to accurately match discovered versions with known CVE disclosures.`,
        },
        {
          id: 'q4',
          question: `What risk is introduced by running active vulnerability scanners at maximum timing rates (-T5) over public or lossy networks?`,
          options: [
            'Packet loss and aggressive timeout thresholds cause scanners to miss open ports and report false negatives.',
            'The target operating system will automatically crash and permanently brick the underlying hardware.',
            'The scanner CLI will permanently lock the local administrative terminal session.',
            'Network routers will automatically convert all TCP traffic into uncompressed video streams.',
          ],
          correctIndex: 0,
          explanation: `-T5 reduces wait timeouts to milliseconds; on congested or rate-limited links, dropped packets produce misleading false-negative results.`,
        },
      ]
    }
    if (pNum === 3) {
      return [
        {
          id: 'q1',
          question: `When testing web applications for SQL Injection (SQLi), what mechanism causes the vulnerability to exist?`,
          options: [
            'Untrusted user input is directly concatenated into SQL query strings rather than bound via parameterized prepared statements.',
            'The database server runs on a non-standard network port without SSL certificate pinning.',
            'The web application utilizes relational foreign keys between users and transaction records.',
            'The database schema contains more than three normalized tables.',
          ],
          correctIndex: 0,
          explanation: `SQL injection occurs when unvalidated input is concatenated directly into SQL command strings, altering query syntax.`,
        },
        {
          id: 'q2',
          question: `In Metasploit, what is the architectural distinction between a staged payload (e.g., meterpreter/reverse_tcp) and a stageless payload?`,
          options: [
            'Staged payloads send a compact initial stub to fetch the larger payload over the network; stageless payloads deliver the entire binary at once.',
            'Staged payloads only work on 32-bit Windows systems while stageless payloads work exclusively on ARM Linux.',
            'Stageless payloads require active root SSH credentials to establish a shell session.',
            'Staged payloads never communicate over TCP/IP network sockets.',
          ],
          correctIndex: 0,
          explanation: `Stagers are small memory stubs used when exploit buffer size is constrained; they establish a socket connection and download the full Meterpreter stage.`,
        },
        {
          id: 'q3',
          question: `During Linux privilege escalation enumeration, what does the command 'sudo -l' display to an authenticated user?`,
          options: [
            'The list of commands the invoking user is permitted (or forbidden) to execute with elevated sudo privileges.',
            'The encrypted password hashes of all users stored inside /etc/shadow.',
            'The real-time CPU and memory utilization of the system kernel.',
            'The history of all bash commands executed by the root user over the last 30 days.',
          ],
          correctIndex: 0,
          explanation: `'sudo -l' checks sudoers policy rules and enumerates specific binary execution rights granted to the current account.`,
        },
        {
          id: 'q4',
          question: `How does Cross-Site Scripting (XSS) compromise user security in web applications?`,
          options: [
            "By injecting malicious JavaScript that executes inside a victim's browser context, potentially stealing session cookies or tokens.",
            'By overwriting database table schemas with raw binary executables.',
            'By disconnecting the host machine from the physical power grid.',
            'By bypassing network router firewalls using unauthenticated ICMP echo pings.',
          ],
          correctIndex: 0,
          explanation: `XSS executes unauthorized scripts within the victim's authenticated browser session, allowing attackers to hijack session credentials.`,
        },
      ]
    }
    return [
      {
        id: 'q1',
        question: `In Active Directory environments, what architectural vulnerability enables Kerberoasting attacks?`,
        options: [
          'Any authenticated domain user can request Kerberos TGS tickets for Service Principal Names (SPNs) and crack the service account hash offline.',
          'Domain controllers transmit cleartext passwords in unencrypted DNS query broadcasts.',
          'Active Directory automatically disables Kerberos encryption when servers restart.',
          'Workstations share identical local administrator passwords stored in public LDAP attributes.',
        ],
        correctIndex: 0,
        explanation: `Kerberos grants encrypted TGS tickets to any domain user for registered SPNs; attackers extract the service password hash from ticket data for offline dictionary attacks.`,
      },
      {
        id: 'q2',
        question: `What defensive host hardening control provides the most effective mitigation against lateral movement using PsExec or remote WMI?`,
        options: [
          'Enforcing unique local administrator passwords (LAPS), disabling SMBv1, and restricting incoming RPC/SMB between workstation endpoints.',
          'Assigning domain administrator rights to all developer service accounts.',
          'Allowing all inbound TCP traffic across port 445 on client workstations.',
          'Disabling Windows Defender and event log forwarding across all domain endpoints.',
        ],
        correctIndex: 0,
        explanation: `LAPS prevents credential reuse across endpoints, while host firewall policies blocking lateral SMB traffic contain compromise blast radiuses.`,
      },
      {
        id: 'q3',
        question: `Why is egress network filtering considered a critical defense-in-depth posture for production servers?`,
        options: [
          'It prevents compromised hosts from initiating unauthorized outbound command-and-control beacons or exfiltrating data to attacker servers.',
          'It accelerates inbound web page download speeds for public internet visitors.',
          'It eliminates the need for database user authentication and password hashing.',
          'It automatically fixes unpatched software bugs in third-party libraries.',
        ],
        correctIndex: 0,
        explanation: `Strict egress rules restrict outbound traffic to whitelisted endpoints and ports, neutralizing reverse shells and data exfiltration channels.`,
      },
      {
        id: 'q4',
        question: `What essential information must be documented in a professional penetration testing remediation report?`,
        options: [
          'Executive summary, technical vulnerability findings with reproducible PoCs, CVSS risk ratings, and prioritized remediation actions.',
          'Raw packet captures without narrative context, tool output logs, and unverified exploit source code.',
          'A simple statement that all systems are either 100% secure or completely broken.',
          'Recommendations to disconnect the company network permanently from the internet.',
        ],
        correctIndex: 0,
        explanation: `A professional report translates technical risk into executive context with verified proof-of-concept evidence and actionable remediation steps.`,
      },
    ]
  }

  if (
    context.includes('sql') ||
    context.includes('database') ||
    context.includes('data') ||
    context.includes('relational') ||
    context.includes('query')
  ) {
    if (pNum === 1) {
      return [
        {
          id: 'q1',
          question: `What is the logical order of query processing operations executed by a relational database engine?`,
          options: [
            'FROM and JOIN first, then WHERE filtering, GROUP BY, HAVING, SELECT projection, and ORDER BY.',
            'SELECT projection is computed before table scans or join predicates occur.',
            'ORDER BY sorting is calculated before WHERE filtering evaluates row conditions.',
            'HAVING filters individual rows before aggregate grouping takes place.',
          ],
          correctIndex: 0,
          explanation: `The relational engine resolves tables and joins first, applies row filters, aggregates groups, projects columns, and finally sorts results.`,
        },
        {
          id: 'q2',
          question: `How does three-valued SQL logic handle NULL values in comparison expressions?`,
          options: [
            'Comparisons with NULL evaluate to UNKNOWN, requiring IS NULL or COALESCE for safe predicate handling.',
            'NULL automatically evaluates to zero or an empty string in all comparisons.',
            'NULL values are always excluded by default without affecting boolean evaluation.',
            'The NOT IN operator automatically ignores NULL values without corrupting subquery outputs.',
          ],
          correctIndex: 0,
          explanation: `In three-valued logic, comparisons with NULL evaluate to UNKNOWN, meaning standard equality checks fail to match missing values.`,
        },
        {
          id: 'q3',
          question: `What primary guarantee does the Third Normal Form (3NF) enforce in relational schema design?`,
          options: [
            'Every non-key attribute must depend directly on the primary key, eliminating transitive dependencies.',
            'Every table must contain at least five separate indexed foreign key relationships.',
            'All text columns must be stored as uncompressed JSON binary blobs.',
            'Queries must never require joins across more than two relational entities.',
          ],
          correctIndex: 0,
          explanation: `3NF ensures non-key attributes depend only on the primary key and not on other non-key attributes, preventing data anomalies.`,
        },
        {
          id: 'q4',
          question: `What is the risk of using 'SELECT *' in production analytical queries?`,
          options: [
            'It reads unneeded columns from disk into memory buffers, prevents index-only scans, and increases network bandwidth.',
            'It automatically drops primary key constraints from the underlying table.',
            'It corrupts foreign key cascades across dependent tables.',
            'It causes the database server to restart its background daemon.',
          ],
          correctIndex: 0,
          explanation: `Explicit column projection reduces I/O throughput, leverages covering indexes, and prevents application breakage when schemas evolve.`,
        },
      ]
    }
    if (pNum === 2) {
      return [
        {
          id: 'q1',
          question: `When joining across a one-to-many relationship, what causes unintended row multiplication (fan-out)?`,
          options: [
            'Joining on non-unique foreign keys without deduplicating or aggregating the secondary table records.',
            'Joining two tables on unique, indexed primary key constraints.',
            'Using explicit column aliasing in the SELECT projection list.',
            'Applying a LIMIT clause to paginate relational results.',
          ],
          correctIndex: 0,
          explanation: `Joining on non-unique keys duplicates left-side rows for every matching right-side record, distorting sum and count aggregates.`,
        },
        {
          id: 'q2',
          question: `What is the critical operational distinction between the WHERE clause and the HAVING clause?`,
          options: [
            'WHERE filters individual rows before grouping takes place; HAVING filters aggregated groups after GROUP BY evaluation.',
            'WHERE only works on numeric columns while HAVING works only on text strings.',
            'HAVING is evaluated before table scans and joins are resolved.',
            'WHERE requires window functions to be defined inside its predicate expression.',
          ],
          correctIndex: 0,
          explanation: `WHERE filters individual rows prior to grouping, whereas HAVING evaluates aggregate conditions on groups produced by GROUP BY.`,
        },
        {
          id: 'q3',
          question: `Why does a LEFT JOIN convert to an INNER JOIN if you place a right-table filter condition inside the WHERE clause?`,
          options: [
            'Unmatched right-table columns contain NULL; evaluating predicates like "r.status = \'ACTIVE\'" in WHERE drops rows where r.status is NULL.',
            'The database optimizer automatically rewrites all outer joins into inner joins for caching.',
            'LEFT JOIN syntax is deprecated in modern relational SQL standards.',
            'Right-table indexes reject outer join queries automatically.',
          ],
          correctIndex: 0,
          explanation: `Filters in the WHERE clause evaluate after the join; because NULL = 'ACTIVE' evaluates to UNKNOWN, non-matching rows are discarded.`,
        },
        {
          id: 'q4',
          question: `How does COALESCE(expression, default_value) enhance analytical data reliability?`,
          options: [
            'It returns the first non-null argument, replacing NULL values with safe fallback defaults.',
            'It forces sequential table scans across all database partitions.',
            'It sorts result rows in ascending chronological order.',
            'It converts relational data directly into unformatted XML strings.',
          ],
          correctIndex: 0,
          explanation: `COALESCE prevents arithmetic errors and missing metric values by providing deterministic fallback values for null expressions.`,
        },
      ]
    }
    if (pNum === 3) {
      return [
        {
          id: 'q1',
          question: `How do analytical window functions differ from standard GROUP BY aggregations?`,
          options: [
            'Window functions calculate metrics across partitions without collapsing individual rows in the result set.',
            'Window functions permanently remove duplicate records from disk tables.',
            'Window functions can only be executed by administrative database superusers.',
            'Window functions can never be combined with ORDER BY expressions.',
          ],
          correctIndex: 0,
          explanation: `Unlike GROUP BY, which collapses multiple rows into a single summary record, window functions retain row identity while computing aggregate partitions.`,
        },
        {
          id: 'q2',
          question: `What is the behavioral difference between RANK() and DENSE_RANK() when encountering tied values?`,
          options: [
            'RANK() skips rank numbers after a tie (e.g., 1, 2, 2, 4); DENSE_RANK() does not skip rank numbers (e.g., 1, 2, 2, 3).',
            'RANK() only evaluates negative numbers while DENSE_RANK() evaluates positive numbers.',
            'DENSE_RANK() drops tied rows from the query output completely.',
            'RANK() requires recursive CTE syntax to calculate sequence numbers.',
          ],
          correctIndex: 0,
          explanation: `RANK leaves gaps in sequence after ties, whereas DENSE_RANK produces continuous sequential rank numbers without skipping values.`,
        },
        {
          id: 'q3',
          question: `What is the primary function of the LAG(column, offset) window function?`,
          options: [
            'It accesses the value of a column from a preceding row within the same window partition without a self-join.',
            'It slows down query execution to reduce server CPU temperatures.',
            'It moves the current row to the end of the database table.',
            'It deletes old historical audit records from disk.',
          ],
          correctIndex: 0,
          explanation: `LAG allows queries to inspect prior row values in sequence, enabling simple month-over-month and event-delta calculations.`,
        },
        {
          id: 'q4',
          question: `Why can window functions NOT be placed directly inside a WHERE clause filter?`,
          options: [
            'WHERE is evaluated before window functions are computed; filtering on window results requires a CTE or subquery.',
            'Database query parsers reject window functions outside of trigger procedures.',
            'Window functions only operate on indexed primary keys.',
            'The SQL standard limits window functions to single-table schemas.',
          ],
          correctIndex: 0,
          explanation: `Logical query execution evaluates WHERE before computing window functions; filtering on window values must occur in an outer query or CTE.`,
        },
      ]
    }
    return [
      {
        id: 'q1',
        question: `How does the database query planner utilize table histograms and statistics during execution optimization?`,
        options: [
          'To estimate row selectivity and I/O costs, choosing between sequential scans, index scans, and hash joins.',
          'To automatically encrypt all customer records with randomized cryptographic keys.',
          'To rewrite SQL queries into procedural assembly code.',
          'To delete obsolete database tables when storage reaches capacity.',
        ],
        correctIndex: 0,
        explanation: `Histograms allow query optimizers to estimate result set cardinality and select the lowest-cost execution plan.`,
      },
      {
        id: 'q2',
        question: `What makes a query predicate "SARGable" (Search Argument Able)?`,
        options: [
          'It allows the database engine to utilize B-Tree indexes directly without wrapping indexed columns in functions.',
          'It requires full table scans across every query execution cycle.',
          'It runs exclusively within uncommitted read transaction isolations.',
          'It prevents queries from returning more than ten rows.',
        ],
        correctIndex: 0,
        explanation: `SARGable predicates (e.g., col >= '2025-01-01' vs DATE(col) = '2025-01-01') allow the planner to traverse B-Tree index branches efficiently.`,
      },
      {
        id: 'q3',
        question: `What is an Index-Only Scan, and why is it faster than a standard Index Scan?`,
        options: [
          'All requested columns are satisfied directly from the index structure, avoiding expensive heap table lookups.',
          'It bypasses operating system memory buffers completely.',
          'It runs queries in parallel across multiple physical data centers.',
          'It disables write locks across the entire database cluster.',
        ],
        correctIndex: 0,
        explanation: `Index-Only Scans retrieve all projected data directly from index leaf pages (or INCLUDE columns), eliminating secondary table heap visits.`,
      },
      {
        id: 'q4',
        question: `When designing a composite index on (status, created_at), which column should generally be positioned first?`,
        options: [
          'Equality-filtered columns (e.g., status) should precede range-filtered columns (e.g., created_at).',
          'Range-filtered columns must always be placed first regardless of query patterns.',
          'Column order has zero impact on composite B-Tree traversal performance.',
          'Text columns must always follow timestamp columns.',
        ],
        correctIndex: 0,
        explanation: `B-Trees can navigate composite keys efficiently when equality filters narrow the tree search before range bounds are scanned.`,
      },
    ]
  }

  // General Domain Calibrated Quiz
  return [
    {
      id: 'q1',
      question: `What is the primary objective of ${phaseLabel} for ${cleanTitle}?`,
      options: [
        `Establishing verified competency in the core principles, workflows, and diagnostic criteria of ${cleanTitle}.`,
        'Bypassing prerequisite validation to accelerate initial delivery.',
        'Hardcoding execution parameters without documenting environmental dependencies.',
        'Treating edge cases as negligible anomalies that require no formal handling.',
      ],
      correctIndex: 0,
      explanation: `Mastering this phase provides the technical baseline required for advanced execution and operational reliability.`,
    },
    {
      id: 'q2',
      question: `When executing workflows for ${cleanTitle}, which procedure ensures consistent, high-quality outcomes?`,
      options: [
        'Following systematic procedural steps, validating inputs at boundary gates, and maintaining clean documentation.',
        'Ad-hoc trial-and-error adjustments without recording baseline metrics.',
        'Skipping diagnostic tests to reduce turnaround time.',
        'Relying on deprecated legacy practices without verifying current standards.',
      ],
      correctIndex: 0,
      explanation: `Systematic procedures with input validation ensure repeatable results and prevent compounding downstream errors.`,
    },
    {
      id: 'q3',
      question: `How should practitioner diagnostics be conducted when unexpected results occur in ${cleanTitle}?`,
      options: [
        'By systematically isolating variables, examining failure logs, and validating against benchmark specifications.',
        'Restarting the procedure repeatedly without investigating underlying root causes.',
        'Assuming input data is flawless and altering core validation thresholds instead.',
        'Ignoring variance if the overall workflow completes without fatal termination.',
      ],
      correctIndex: 0,
      explanation: `Root cause analysis and variable isolation distinguish transient environmental anomalies from fundamental procedural flaws.`,
    },
    {
      id: 'q4',
      question: `What standard demonstrates verified pedagogical mastery in ${cleanTitle}?`,
      options: [
        'The ability to explain core principles from memory, execute complex challenge drills, and diagnose edge-case failures.',
        'Passive completion of video viewing without hands-on verification.',
        'Memorizing high-level terminology without understanding underlying mechanics.',
        'Relying on automated templates without understanding how parameters interact.',
      ],
      correctIndex: 0,
      explanation: `True mastery requires both theoretical comprehension and autonomous hands-on troubleshooting under realistic domain conditions.`,
    },
  ]
}

function resolveVideo(
  item: ApiRoadmapItem | null,
  mod: ApiRoadmapModule | null,
  rm: ApiRoadmap,
): { url: string; title: string; channel: string; durationSec: number } {
  // 1. Direct item video
  if (
    item?.primaryResource?.url &&
    (item.primaryResource.url.includes('youtube') || item.primaryResource.url.includes('youtu.be'))
  ) {
    return {
      url: item.primaryResource.url,
      title: pickText(item.primaryResource.title, item.title),
      channel: pickText(item.primaryResource.channelName, 'YouTube'),
      durationSec: Math.max(
        1200,
        positiveOr(
          item.primaryResource.durationSeconds,
          item.estMinutes ? item.estMinutes * 60 : 1200,
        ),
      ),
    }
  }

  // 2. Any video item in the SAME module (never leak to other modules)
  const modVideo = mod?.items?.find(
    (i) =>
      i.primaryResource?.url &&
      (i.primaryResource.url.includes('youtube') || i.primaryResource.url.includes('youtu.be')),
  )
  if (modVideo?.primaryResource?.url) {
    return {
      url: modVideo.primaryResource.url,
      title: pickText(modVideo.primaryResource.title, modVideo.title),
      channel: pickText(modVideo.primaryResource.channelName, 'YouTube'),
      durationSec: Math.max(
        1200,
        positiveOr(
          modVideo.primaryResource.durationSeconds,
          modVideo.estMinutes ? modVideo.estMinutes * 60 : 1200,
        ),
      ),
    }
  }

  // 3. Dynamic topic-aware resolution for this specific module index & goal
  const modIndex = mod?.orderIndex ?? 1
  const otherModuleUrls = new Set<string>()
  for (const otherMod of rm.modules) {
    if (otherMod.id !== mod?.id) {
      for (const it of otherMod.items ?? []) {
        if (it.primaryResource?.url) {
          otherModuleUrls.add(it.primaryResource.url)
        }
      }
    }
  }
  const topicVideo = resolveTopicVideo(
    pickText(rm.title, mod?.title, 'Learning Topic'),
    modIndex,
    pickText(item?.title, mod?.title) || undefined,
    otherModuleUrls,
  )
  return {
    url: topicVideo.url,
    title: topicVideo.title,
    channel: topicVideo.channel,
    durationSec: topicVideo.durationSec,
  }
}

export function LearningItemViewPage() {
  const { roadmapId = 'demo-roadmap-1', itemId = 'item-1' } = useParams<{
    roadmapId: string
    itemId: string
  }>()
  const playerRef = useRef<LumoraPlayerRef | null>(null)

  // Roadmap & Item State
  const [roadmap, setRoadmap] = useState<ApiRoadmap | null>(null)
  const [currentModule, setCurrentModule] = useState<ApiRoadmapModule | null>(null)
  const [currentItem, setCurrentItem] = useState<ApiRoadmapItem | null>(null)
  const [allItems, setAllItems] = useState<ApiRoadmapItem[]>([])
  const [currentItemIndex, setCurrentItemIndex] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  // Player state
  const [currentVideoUrl, setCurrentVideoUrl] = useState('')
  const [currentVideoTitle, setCurrentVideoTitle] = useState('')
  const [channelTitle, setChannelTitle] = useState('YouTube')
  const [seekSeconds, setSeekSeconds] = useState<number | undefined>(undefined)
  const [activeChapterIndex, setActiveChapterIndex] = useState(0)
  const [chapters, setChapters] = useState<ChapterItem[]>([])
  const [segments, setSegments] = useState<TranscriptSegment[]>([])

  // Lesson status state
  const [isCompleted, setIsCompleted] = useState(false)
  const [isBookmarked, setIsBookmarked] = useState(false)

  // Notes state
  const storageKey = `lumora_notes_${roadmapId}_${itemId}`
  const [notesText, setNotesText] = useState('')
  const [notesSavedAlert, setNotesSavedAlert] = useState(false)

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([])
  const [userAnswers, setUserAnswers] = useState<Record<string, number>>({})
  const [quizSubmitted, setQuizSubmitted] = useState(false)

  // AI Tutor chat state
  const [tutorMode, setTutorMode] = useState<TutorMode>('EXPLAIN')
  const [tutorMessages, setTutorMessages] = useState<TutorMessageItem[]>([])
  const [tutorInput, setTutorInput] = useState('')
  const [tutorLoading, setTutorLoading] = useState(false)
  const tutorEndRef = useRef<HTMLDivElement | null>(null)

  // YouTube Alternatives search modal state
  const [showSearchModal, setShowSearchModal] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<YouTubeSearchResultItem[]>([])
  const [isSearching, setIsSearching] = useState(false)

  // Load Roadmap and Item Data
  useEffect(() => {
    let isMounted = true
    setIsLoading(true)

    void roadmapService.getRoadmap(roadmapId).then((rm) => {
      if (!isMounted) return

      setRoadmap(rm)
      const flatItems = rm.modules.flatMap((m) => m.items ?? [])
      setAllItems(flatItems)

      let item = flatItems.find((i) => i.id === itemId)
      if (!item && flatItems.length > 0) {
        item = flatItems[0]
      }
      setCurrentItem(item ?? null)

      const mod =
        rm.modules.find((m) => (m.items ?? []).some((i) => i.id === item?.id)) ??
        rm.modules[0] ??
        null
      setCurrentModule(mod)

      const itemIdx = flatItems.findIndex((i) => i.id === item?.id)
      setCurrentItemIndex(itemIdx >= 0 ? itemIdx : 0)
      setIsCompleted(Boolean(item?.isCompleted))

      // Resolve video and metadata
      const resolved = resolveVideo(item ?? null, mod, rm)
      setCurrentVideoUrl(resolved.url)
      setCurrentVideoTitle(resolved.title)
      setChannelTitle(resolved.channel)

      // Generate chapters and transcript (initial baseline)
      const chapList = generateDynamicChapters(
        pickText(mod?.title, item?.title, rm.title),
        resolved.durationSec,
        mod?.phase ?? '',
      )
      setChapters(chapList)
      setSegments(
        generateDynamicSegments(
          pickText(mod?.title, item?.title, rm.title),
          pickText(rm.domain, 'Technology'),
          resolved.durationSec,
          mod?.phase ?? '',
        ),
      )

      // Asynchronously fetch real caption segments from API if available
      const ytMatch =
        /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/.exec(
          resolved.url,
        )
      const targetResourceId =
        item?.primaryResourceId ?? item?.primaryResource?.id ?? (ytMatch ? ytMatch[1] : null)

      if (targetResourceId) {
        api
          .get<{
            fullText?: string
            segments?: { start: number; end: number; text: string }[]
          } | null>(`/api/v1/resources/${targetResourceId}/transcript`)
          .then((res) => {
            if (!isMounted) return
            if (res?.segments && res.segments.length > 0) {
              const mappedSegments: TranscriptSegment[] = res.segments.map((seg, idx) => ({
                id: `real-seg-${String(idx)}`,
                start: seg.start,
                end: seg.end,
                topic: seg.text.length > 60 ? `${seg.text.slice(0, 57)}...` : seg.text,
                text: seg.text,
              }))
              setSegments(mappedSegments)

              if (mappedSegments.length >= 5) {
                const step = Math.floor(mappedSegments.length / 5)
                const realChapters: ChapterItem[] = [
                  {
                    time: 0,
                    label: `00:00 Introduction: ${pickText(mod?.title, item?.title, rm.title)}`,
                    duration: formatDuration(mappedSegments[step]?.start ?? 60),
                  },
                  {
                    time: mappedSegments[step]?.start ?? 60,
                    label: `${formatTime(mappedSegments[step]?.start ?? 60)} ${mappedSegments[step]?.topic ?? ''}`,
                    duration: formatDuration(mappedSegments[step * 2]?.start ?? 120),
                  },
                  {
                    time: mappedSegments[step * 2]?.start ?? 120,
                    label: `${formatTime(mappedSegments[step * 2]?.start ?? 120)} Core Walkthrough`,
                    duration: formatDuration(mappedSegments[step * 3]?.start ?? 180),
                  },
                  {
                    time: mappedSegments[step * 3]?.start ?? 180,
                    label: `${formatTime(mappedSegments[step * 3]?.start ?? 180)} Implementation Details`,
                    duration: formatDuration(mappedSegments[step * 4]?.start ?? 240),
                  },
                  {
                    time: mappedSegments[step * 4]?.start ?? 240,
                    label: `${formatTime(mappedSegments[step * 4]?.start ?? 240)} Summary & Review`,
                    duration: formatDuration(
                      Math.max(60, resolved.durationSec - (mappedSegments[step * 4]?.start ?? 240)),
                    ),
                  },
                ]
                setChapters(realChapters)
              }

              // Automatically synthesize or refine notes with real transcript if current notes are empty or boilerplate!
              const currentSaved = localStorage.getItem(`lumora_notes_${roadmapId}_${itemId}`)
              if (
                !currentSaved ||
                isYouTubeBoilerplate(currentSaved) ||
                currentSaved.length < 250
              ) {
                const freshNotes = synthesizeTranscriptIntoCoreNotes({
                  moduleTitle: pickText(mod?.title, item?.title, rm.title),
                  lessonTitle: pickText(item?.title, mod?.title, 'Lesson'),
                  domain: pickText(rm.domain, 'Technology'),
                  phase: mod?.phase ?? '',
                  segments: mappedSegments,
                  fullTranscriptText: res.fullText,
                  rawDescription: item?.primaryResource?.description ?? '',
                })
                setNotesText(freshNotes)
                localStorage.setItem(`lumora_notes_${roadmapId}_${itemId}`, freshNotes)
              }
            }
          })
          .catch(() => {
            // Keep dynamic outline as resilient fallback
          })
      }

      // Quiz questions
      setQuizQuestions(
        generateDynamicQuiz(
          pickText(mod?.title, item?.title, 'this module'),
          mod?.phase ?? '',
          rm.domain ?? '',
        ),
      )
      setUserAnswers({})
      setQuizSubmitted(false)

      // Initialize notes: never present raw YouTube description noise to user
      const savedNotes = localStorage.getItem(`lumora_notes_${roadmapId}_${itemId}`)
      const isStaleOrBoilerplate =
        !savedNotes ||
        savedNotes.startsWith('### ') ||
        isYouTubeBoilerplate(savedNotes) ||
        savedNotes.length < 150

      const rawDesc =
        item?.type === 'ARTICLE' && item.primaryResource?.description
          ? item.primaryResource.description
          : pickText(
              mod?.items?.find((i) => i.type === 'ARTICLE' && i.primaryResource?.description)
                ?.primaryResource?.description,
              item?.primaryResource?.description,
            )

      if (!isStaleOrBoilerplate && savedNotes) {
        setNotesText(savedNotes)
      } else {
        // Synthesize rich, real core notes from available transcript/chapters/descriptions
        const initialNotes = synthesizeTranscriptIntoCoreNotes({
          moduleTitle: pickText(mod?.title, item?.title, rm.title),
          lessonTitle: pickText(item?.title, mod?.title, 'Lesson'),
          domain: pickText(rm.domain, 'Technology'),
          phase: mod?.phase ?? '',
          segments: [],
          rawDescription: rawDesc,
        })
        setNotesText(initialNotes)
        localStorage.setItem(`lumora_notes_${roadmapId}_${itemId}`, initialNotes)
      }

      // Initialize AI Tutor greeting
      const currentTopicName = pickText(mod?.title, item?.title, rm.title)
      setTutorMessages([
        {
          id: `welcome-${String(Date.now())}`,
          sender: 'TUTOR',
          content: `👋 Welcome! I am your Lumora AI Tutor for **${currentTopicName}** in the *${rm.title}* track.\n\nAsk me anything about this lesson, request step-by-step code explanations, or explore edge cases!`,
          mode: 'EXPLAIN',
          createdAt: new Date().toISOString(),
        },
      ])

      // Default search query
      setSearchQuery(`${currentTopicName} tutorial deep dive`)
      setIsLoading(false)
    })

    return () => {
      isMounted = false
    }
  }, [roadmapId, itemId])

  // Handle seeking
  const handleSeek = (seconds: number, chapterIdx?: number) => {
    setSeekSeconds(seconds)
    playerRef.current?.seekTo(seconds)
    if (typeof chapterIdx === 'number') {
      setActiveChapterIndex(chapterIdx)
    }
  }

  // Auto-save notes
  useEffect(() => {
    if (!notesText || isLoading) return
    localStorage.setItem(storageKey, notesText)
    setNotesSavedAlert(true)
    const timer = setTimeout(() => {
      setNotesSavedAlert(false)
    }, 2000)
    return () => {
      clearTimeout(timer)
    }
  }, [notesText, storageKey, isLoading])

  const handleSearchVideos = async (query: string) => {
    if (!query.trim()) return
    setIsSearching(true)
    try {
      const res = await youtubeApiService.search(query, 6)
      setSearchResults(res.items)
    } catch (err) {
      console.error('Failed to search youtube:', err)
    } finally {
      setIsSearching(false)
    }
  }

  const handleSwitchVideo = (video: YouTubeSearchResultItem) => {
    setCurrentVideoUrl(`https://www.youtube.com/watch?v=${video.id}`)
    setCurrentVideoTitle(video.title)
    setChannelTitle(video.channelTitle)
    setShowSearchModal(false)
    handleSeek(0, 0)
  }

  const handleSelectAlternativeResource = (res: AlternativeResourceItem) => {
    if (res.platform === 'YouTube' && res.url) {
      setCurrentVideoUrl(res.url)
      setCurrentVideoTitle(res.title)
      setChannelTitle(res.author)
      handleSeek(0, 0)
    }
  }

  const handleToggleComplete = () => {
    const nextStatus = !isCompleted
    setIsCompleted(nextStatus)
    if (roadmap && currentItem?.id) {
      void roadmapService.updateItemProgress(roadmap.id, currentItem.id, nextStatus)
    }
  }

  const handleReanalyzeTranscript = () => {
    const rawDesc = currentItem?.primaryResource?.description ?? ''
    const refined = synthesizeTranscriptIntoCoreNotes({
      moduleTitle: pickText(currentModule?.title, currentItem?.title, roadmap?.title, 'Module'),
      lessonTitle: pickText(currentItem?.title, currentModule?.title, 'Lesson'),
      domain: pickText(roadmap?.domain, 'Technology'),
      phase: currentModule?.phase ?? '',
      segments: segments,
      rawDescription: rawDesc,
    })
    setNotesText(refined)
    if (roadmapId && itemId) {
      localStorage.setItem(`lumora_notes_${roadmapId}_${itemId}`, refined)
    }
    setNotesSavedAlert(true)
    setTimeout(() => {
      setNotesSavedAlert(false)
    }, 2500)
  }

  const handleSaveNotesToWorkspace = () => {
    if (roadmapId && itemId) {
      localStorage.setItem(`lumora_notes_${roadmapId}_${itemId}`, notesText)
    }
    const noteId = `note-${itemId || String(Date.now())}`
    void workspaceApiService.saveNote({
      id: noteId,
      title: `${pickText(currentItem?.title, currentModule?.title, 'Lesson')} — Core Study Notes`,
      content: notesText,
      folder: pickText(roadmap?.title, 'Curriculum Study Notes'),
      tags: [pickText(roadmap?.domain, 'Curriculum'), 'Study Guide'],
      resourceId: currentItem?.primaryResourceId ?? null,
      itemId: currentItem?.id ?? null,
      updatedAt: new Date().toISOString(),
    })
    setNotesSavedAlert(true)
    setTimeout(() => {
      setNotesSavedAlert(false)
    }, 2500)
  }

  const handleSendTutorMessage = async (queryToSend?: string) => {
    const q = queryToSend ?? tutorInput
    if (!q.trim() || tutorLoading) return

    const topic = pickText(currentModule?.title, currentItem?.title, roadmap?.title, 'this lesson')

    const userMsg: TutorMessageItem = {
      id: `user-${String(Date.now())}`,
      sender: 'USER',
      content: q,
      mode: tutorMode,
      startSec: seekSeconds ?? 0,
      createdAt: new Date().toISOString(),
    }

    setTutorMessages((prev) => [...prev, userMsg])
    if (!queryToSend) setTutorInput('')
    setTutorLoading(true)

    try {
      const res = await tutorApiService.chat({
        query: q,
        mode: tutorMode,
        resourceId: itemId,
        currentSec: seekSeconds ?? 0,
      })

      const botMsg: TutorMessageItem = {
        id: `tutor-${String(Date.now())}`,
        sender: 'TUTOR',
        content: res.reply,
        mode: res.mode,
        citations: res.citations,
        createdAt: new Date().toISOString(),
      }
      setTutorMessages((prev) => [...prev, botMsg])
    } catch (err) {
      console.warn('Tutor service fallback active:', err)
      const fallbackReply =
        tutorMode === 'ELI5'
          ? `Think of **${topic}** like building blocks. Rather than trying to do everything at once, each piece has a single responsibility. This gives you high clarity and keeps the system easy to reason about.`
          : tutorMode === 'SOCRATIC'
            ? `When designing solutions with **${topic}**, how would your approach change if your data throughput or concurrency increased by a factor of 100?`
            : `**${topic}** focuses on robust modularity, idiomatic conventions, and predictable execution.\n\nKey takeaways:\n- Establish clear mental models and separation of concerns\n- Enforce structured error boundaries and validation\n- Test critical failure modes before shipping to production.`

      const botMsg: TutorMessageItem = {
        id: `tutor-${String(Date.now())}`,
        sender: 'TUTOR',
        content: fallbackReply,
        mode: tutorMode,
        citations: [
          {
            markerIndex: 1,
            chunkId: 'chunk-overview',
            quote: `Direct coverage of ${topic} concepts.`,
          },
        ],
        createdAt: new Date().toISOString(),
      }
      setTutorMessages((prev) => [...prev, botMsg])
    } finally {
      setTutorLoading(false)
      tutorEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  if (isLoading || !roadmap) {
    return (
      <div className="w-full max-w-[1460px] mx-auto px-4 sm:px-6 lg:px-8 py-20 flex flex-col items-center justify-center gap-4 text-center">
        <div className="w-10 h-10 border-4 border-brand border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-semibold text-secondary">Loading your personalized lesson...</p>
      </div>
    )
  }

  // Derived lesson navigation
  const prevItem = currentItemIndex > 0 ? allItems[currentItemIndex - 1] : undefined
  const nextItem =
    currentItemIndex < allItems.length - 1 ? allItems[currentItemIndex + 1] : undefined

  const previousLesson = prevItem
    ? {
        id: pickText(prevItem.id, `item-${String(currentItemIndex)}`),
        title: prevItem.title,
      }
    : null

  const nextLesson = nextItem
    ? {
        id: pickText(nextItem.id, `item-${String(currentItemIndex + 2)}`),
        title: nextItem.title,
      }
    : null

  // Derived skills list for skill section
  const skillsForSection: LessonSkillItem[] = roadmap.modules.slice(0, 6).map((m, idx) => ({
    id: pickText(m.id, `mod-${String(idx)}`),
    name: m.title,
    status: m.isCompleted
      ? 'MASTERED'
      : m.id === currentModule?.id
        ? 'LEARNING'
        : m.isUnlocked
          ? 'LEARNING'
          : 'LOCKED',
    mastery: m.isCompleted ? 100 : m.id === currentModule?.id ? 65 : m.isUnlocked ? 35 : 0,
    levelLabel: m.isCompleted
      ? 'Mastered'
      : m.id === currentModule?.id
        ? 'In Progress (Active)'
        : m.isUnlocked
          ? 'Unlocked'
          : 'Prerequisite Locked',
  }))

  // Derived alternative resources
  const alternativeResources: AlternativeResourceItem[] = (currentModule?.items ?? [])
    .filter((i) => i.id !== currentItem?.id && i.primaryResource)
    .map((i, idx) => ({
      id: pickText(i.id, `alt-${String(idx)}`),
      title: pickText(i.primaryResource?.title, i.title),
      platform: i.type === 'VIDEO' ? 'YouTube' : 'Article',
      duration: pickText(i.duration, `${String(positiveOr(i.estMinutes, 15))} min`),
      author: pickText(i.primaryResource?.channelName, 'Lumora Curriculum'),
      url: pickText(i.primaryResource?.url, 'https://www.youtube.com'),
      badge: i.type === 'VIDEO' ? 'Video Lesson' : 'Review Notes',
      coverage: Math.max(75, 94 - idx * 4),
      description: pickText(
        i.primaryResource?.description?.slice(0, 140),
        `Complementary lesson material for ${i.title}.`,
      ),
    }))

  return (
    <div className="lesson-page animate-fadeIn">
      {/* 1. LESSON HEADER */}
      <LessonHeader
        roadmapId={roadmap.id}
        roadmapTitle={roadmap.title}
        moduleTitle={pickText(currentModule?.title, 'Curriculum Module')}
        lessonTitle={pickText(currentItem?.title, currentVideoTitle)}
        durationText={pickText(
          currentItem?.duration,
          `${String(positiveOr(currentItem?.estMinutes, 15))}m`,
        )}
        instructor={channelTitle}
        lessonNumber={currentItemIndex + 1}
        totalLessons={Math.max(1, allItems.length)}
        isCompleted={isCompleted}
        isBookmarked={isBookmarked}
        onToggleComplete={handleToggleComplete}
        onToggleBookmark={() => {
          setIsBookmarked(!isBookmarked)
        }}
      />

      {/* 2. VIDEO CENTERPIECE & CHAPTER TIMELINE */}
      <LessonVideoSection
        playerRef={playerRef}
        videoTitle={currentVideoTitle}
        videoUrl={currentVideoUrl}
        seekSeconds={seekSeconds}
        chapters={chapters}
        activeChapterIndex={activeChapterIndex}
        onSeek={handleSeek}
      />

      {/* 3. LESSON WORKSPACE (70% Main Content / 30% AI Tutor Panel) */}
      <div className="lesson-workspace">
        {/* Left Column (70%) */}
        <div className="lesson-workspace__left">
          <LessonContent
            summaryText={pickText(
              currentModule?.description,
              `Master ${pickText(currentItem?.title, currentModule?.title)} through step-by-step video instruction, architectural notes, and practical quizzes.`,
            )}
            learningObjectives={[
              `Understand core mental models and foundational principles for ${pickText(currentModule?.title, currentItem?.title)}`,
              `Analyze real-world architecture patterns, idiomatic practices, and system conventions`,
              `Diagnose common operational bottlenecks, error states, and debugging methodologies`,
              `Apply hands-on knowledge to design and implement reliable production solutions`,
            ]}
            skillTags={[
              pickText(roadmap.domain, 'Technology'),
              pickText(currentModule?.title, 'Core Module'),
              pickText(currentItem?.skillSlug, currentItem?.title, 'Lesson'),
            ].filter(Boolean)}
            segments={segments}
            activeSegmentIndex={activeChapterIndex}
            quizQuestions={quizQuestions}
            userAnswers={userAnswers}
            quizSubmitted={quizSubmitted}
            notesText={notesText}
            notesSavedAlert={notesSavedAlert}
            labDetails={generatePhaseAwareLab(
              pickText(currentModule?.title, currentItem?.title, roadmap.title),
              currentModule?.phase ?? '',
              roadmap.domain ?? '',
              currentItem?.title,
            )}
            initialTab={
              currentItem?.type === 'EXERCISE'
                ? 'LAB'
                : currentItem?.type === 'QUIZ'
                  ? 'QUIZ'
                  : currentItem?.type === 'ARTICLE'
                    ? 'NOTES'
                    : 'OVERVIEW'
            }
            onSeek={handleSeek}
            onSelectQuizOption={(qId, optIdx) => {
              setUserAnswers((prev) => ({ ...prev, [qId]: optIdx }))
            }}
            onSubmitQuiz={() => {
              setQuizSubmitted(true)
            }}
            onResetQuiz={() => {
              setUserAnswers({})
              setQuizSubmitted(false)
            }}
            onChangeNotes={(txt) => {
              setNotesText(txt)
            }}
            onReanalyzeTranscript={handleReanalyzeTranscript}
            onSaveNotesToWorkspace={handleSaveNotesToWorkspace}
            onCompleteLab={handleToggleComplete}
          />

          {/* 4. SKILLS & KNOWLEDGE GRAPH SECTION */}
          <LessonSkillSection skills={skillsForSection} roadmapId={roadmap.id} />

          {/* 5. ALTERNATIVE WAYS TO LEARN */}
          <LessonAlternativeResources
            resources={
              alternativeResources.length > 0
                ? alternativeResources
                : [
                    {
                      id: 'res-default-1',
                      title: `${pickText(currentModule?.title, currentItem?.title)} Architectural Deep Dive`,
                      platform: 'YouTube',
                      duration: '15 min',
                      author: channelTitle,
                      url: currentVideoUrl,
                      badge: 'Direct Match',
                      coverage: 95,
                      description: `Recommended alternative lesson for ${pickText(currentModule?.title, currentItem?.title)}.`,
                    },
                  ]
            }
            onSelectResource={handleSelectAlternativeResource}
            onOpenSearchModal={() => {
              setShowSearchModal(true)
              void handleSearchVideos(searchQuery)
            }}
          />
        </div>

        {/* Right Column (30% Sticky AI Tutor Panel) */}
        <div className="lesson-workspace__right">
          <LessonAITutorPanel
            tutorMode={tutorMode}
            setTutorMode={setTutorMode}
            tutorMessages={tutorMessages}
            tutorInput={tutorInput}
            setTutorInput={setTutorInput}
            tutorLoading={tutorLoading}
            tutorEndRef={tutorEndRef}
            currentSkillName={pickText(currentModule?.title, currentItem?.title, roadmap.title)}
            currentChapterTitle={
              chapters[activeChapterIndex]?.label ?? currentItem?.title ?? 'Overview'
            }
            skillMastery={isCompleted ? 100 : 65}
            onSendMessage={handleSendTutorMessage}
            onSeekToTimestamp={(sec) => {
              handleSeek(sec)
            }}
          />
        </div>
      </div>

      {/* 6. BOTTOM NAVIGATION BAR */}
      <LessonNavigation
        roadmapId={roadmap.id}
        previousLesson={previousLesson}
        nextLesson={nextLesson}
      />

      {/* ALTERNATIVES SEARCH MODAL */}
      {showSearchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <Card
            role="dialog"
            aria-modal="true"
            aria-labelledby="alt-videos-modal-title"
            className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden"
            style={{
              backgroundColor: 'rgb(var(--bg-surface))',
              borderColor: 'rgb(var(--border-subtle))',
            }}
          >
            {/* Modal Header */}
            <div
              className="flex items-center justify-between p-4 border-b"
              style={{
                borderColor: 'rgb(var(--border-subtle))',
                backgroundColor: 'rgb(var(--bg-sunken))',
              }}
            >
              <div className="flex items-center gap-2">
                <Video className="w-4 h-4 text-brand" aria-hidden="true" />
                <h3 id="alt-videos-modal-title" className="text-sm font-bold text-primary">
                  Alternative Learning Videos
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close alternative videos dialog"
                onClick={() => {
                  setShowSearchModal(false)
                }}
                className="p-1 rounded-lg text-secondary hover:text-primary transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Search Bar */}
            <div className="p-4 border-b" style={{ borderColor: 'rgb(var(--border-subtle))' }}>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void handleSearchVideos(searchQuery)
                }}
                className="relative flex items-center"
              >
                <Search className="w-4 h-4 absolute left-3 text-secondary" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  aria-label="Search alternative YouTube lectures"
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                  }}
                  placeholder="Search alternate YouTube lectures..."
                  className="w-full border rounded-xl pl-9 pr-24 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  style={{
                    backgroundColor: 'rgb(var(--bg-sunken))',
                    borderColor: 'rgb(var(--border-subtle))',
                    color: 'rgb(var(--text-primary))',
                  }}
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  className="absolute right-1.5 rounded-lg text-xs py-1 px-3"
                >
                  Search
                </Button>
              </form>
            </div>

            {/* Modal Results List */}
            <div
              className="flex-1 overflow-y-auto p-4 space-y-3"
              role="region"
              aria-label="Alternative videos results"
            >
              {isSearching ? (
                <div
                  className="py-12 flex flex-col items-center justify-center gap-2 text-secondary text-xs"
                  role="status"
                  aria-live="polite"
                >
                  <div
                    className="w-5 h-5 border-2 border-brand border-t-transparent rounded-full animate-spin"
                    aria-hidden="true"
                  />
                  <span>Searching YouTube index...</span>
                </div>
              ) : searchResults.length > 0 ? (
                searchResults.map((vid) => (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => {
                      handleSwitchVideo(vid)
                    }}
                    className="w-full text-left p-3 rounded-2xl border transition-all hover:scale-[1.01] cursor-pointer flex gap-3.5 items-center group focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                    style={{
                      backgroundColor: 'rgb(var(--bg-sunken))',
                      borderColor: 'rgb(var(--border-subtle))',
                    }}
                  >
                    {/* Thumbnail */}
                    <div className="w-28 h-18 rounded-xl overflow-hidden shrink-0 relative bg-black">
                      <img
                        src={vid.thumbnailUrl}
                        alt=""
                        aria-hidden="true"
                        className="w-full h-full object-cover group-hover:opacity-80 transition-opacity"
                      />
                      <div
                        className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40"
                        aria-hidden="true"
                      >
                        <Play className="w-5 h-5 text-white fill-current" />
                      </div>
                    </div>

                    {/* Metadata */}
                    <div className="space-y-1 flex-1 min-w-0">
                      <h4 className="text-xs font-bold text-primary truncate leading-tight group-hover:text-brand">
                        {vid.title}
                      </h4>
                      <p className="text-[11px] text-secondary truncate">{vid.channelTitle}</p>
                      <p className="text-[11px] text-tertiary line-clamp-2 leading-relaxed">
                        {vid.description}
                      </p>
                    </div>
                  </button>
                ))
              ) : (
                <div className="py-12 text-center text-xs text-secondary" role="status">
                  No alternative videos found. Try a different search query.
                </div>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
