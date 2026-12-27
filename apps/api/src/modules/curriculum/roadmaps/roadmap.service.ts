import { Inject, Injectable, Logger } from '@nestjs/common'

import { ForbiddenError, NotFoundError, ValidationError } from '../../../common/errors/app-error'
export const LearningItemType = {
  VIDEO: 'VIDEO',
  ARTICLE: 'ARTICLE',
  EXERCISE: 'EXERCISE',
  QUIZ: 'QUIZ',
  PROJECT: 'PROJECT',
  REVISION: 'REVISION',
} as const
export type LearningItemType = (typeof LearningItemType)[keyof typeof LearningItemType]
import { PrismaService } from '../../../infra/prisma/prisma.service'
import { DailyStatsService } from '../../analytics/services/daily-stats.service'
import { SkillMasteryService } from '../../analytics/services/skill-mastery.service'
import { AiSkillGeneratorService } from '../skills/ai-skill-generator.service'
import { GoalDomainAnalyzerService } from '../skills/goal-domain-analyzer.service'
import { ResourceSkillMatcherService } from '../skills/resource-skill-matcher.service'
import { resolveTopicVideo } from '../skills/topic-videos'

import { DiagnosticAssessmentService } from './diagnostic-assessment.service'
import { LearnerModelService } from './learner-model.service'
import { PlannerAgentService } from './planner-agent.service'
import { RoadmapValidatorService } from './roadmap-validator.service'
import { SkillGapAnalyzerService, type SkillGapAnalysisResult } from './skill-gap-analyzer.service'

import type { DiagnosticEvaluationItem } from './diagnostic-assessment.service'
import type { PlannerOutput } from './planner-agent.service'
import type { AuthenticatedUser } from '../../../common/authenticated-request'
import type {
  GeneratedRelationshipItem,
  GeneratedSkillItem,
} from '../skills/ai-skill-generator.service'
import type { DomainAnalysis } from '../skills/goal-domain-analyzer.service'
import type { MappedResourceItem } from '../skills/resource-skill-matcher.service'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
function safeUuid(val?: string | null): string | null {
  return typeof val === 'string' && UUID_REGEX.test(val) ? val : null
}

interface ParsedGraphData {
  skills: GeneratedSkillItem[]
  relationships: GeneratedRelationshipItem[]
}

function parseGraphResult(raw: unknown): ParsedGraphData {
  const parsed: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw
  if (parsed && typeof parsed === 'object') {
    const record = parsed as Record<string, unknown>
    const skills = Array.isArray(record.skills) ? (record.skills as GeneratedSkillItem[]) : []
    const relationships = Array.isArray(record.relationships)
      ? (record.relationships as GeneratedRelationshipItem[])
      : []
    return { skills, relationships }
  }
  return { skills: [], relationships: [] }
}

function parsePrerequisites(raw: unknown, swallowError = false): Record<string, unknown> {
  if (typeof raw === 'string') {
    if (swallowError) {
      try {
        const parsed: unknown = JSON.parse(raw)
        return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
      } catch {
        return {}
      }
    }
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
  }
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
}

export interface CreateGoalInput {
  title: string
  targetDate?: Date
  hoursPerWeek?: number
  currentLevel?: string
  targetOutcome?: string
  durationWeeks?: number
  motivation?: string
  knowledgeMode?: 'ASSESSMENT' | 'SELF_REPORTED'
  selfReportedKnowledge?: string
  knownSkills?: string[]
}

export interface ProgressUpdateInput {
  learningItemId: string
  progressPercent: number
}

interface RoadmapModuleData {
  title: string
  description: string
  reason?: string
  estimatedHours?: number
  weekStart?: number
  weekEnd?: number
  priority?: string
  orderIndex: number
  items: {
    title: string
    type: LearningItemType
    estMinutes: number
    skillSlug: string | null
    isRequired: boolean
    primaryResourceId: string | null
    completionCriteria?: string | null
    reason?: string | null
  }[]
}

@Injectable()
export class RoadmapService {
  private readonly logger = new Logger(RoadmapService.name)

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AiSkillGeneratorService) private readonly aiSkillGenerator: AiSkillGeneratorService,
    @Inject(ResourceSkillMatcherService)
    private readonly resourceMatcher: ResourceSkillMatcherService,
    @Inject(GoalDomainAnalyzerService) private readonly domainAnalyzer: GoalDomainAnalyzerService,
    @Inject(LearnerModelService) private readonly learnerModelService: LearnerModelService,
    @Inject(SkillGapAnalyzerService) private readonly skillGapAnalyzer: SkillGapAnalyzerService,
    @Inject(PlannerAgentService) private readonly plannerAgent: PlannerAgentService,
    @Inject(RoadmapValidatorService) private readonly roadmapValidator: RoadmapValidatorService,
    @Inject(DiagnosticAssessmentService)
    private readonly diagnosticService: DiagnosticAssessmentService,
    @Inject(SkillMasteryService) private readonly masteryService: SkillMasteryService,
    @Inject(DailyStatsService) private readonly dailyStatsService: DailyStatsService,
  ) {}

  async createGoalAndMatch(user: AuthenticatedUser, input: CreateGoalInput) {
    const knownSkills = input.knownSkills ?? []
    const hoursPerWeek = input.hoursPerWeek ?? 10
    const durationWeeks = input.durationWeeks ?? 12
    const currentLevel = input.currentLevel ?? input.targetOutcome ?? 'BEGINNER'
    const targetOutcome = input.targetOutcome ?? currentLevel
    const motivation = input.motivation ?? 'Career'
    const knowledgeMode = input.knowledgeMode ?? 'ASSESSMENT'

    // 1. Goal Understanding & Domain Classification
    const domainInfo = this.domainAnalyzer.analyzeGoal(input.title)

    const userLevel = (
      currentLevel === 'JOB_READY' ||
      currentLevel === 'EXAM_READY' ||
      currentLevel === 'PROJECT_READY'
        ? 'INTERMEDIATE'
        : currentLevel
    ) as 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'

    // Call Planner Agent to generate a fully dynamic graph based on the user's query
    const graphResult = await this.aiSkillGenerator.generateGraph(user, {
      goal: input.title,
      domain: domainInfo.domain,
      userLevel,
      hoursPerWeek,
      durationWeeks,
      targetOutcome,
    })

    const goal = await this.prisma.goal.create({
      data: {
        userId: user.id,
        title: input.title,
        ...(input.targetDate ? { targetDate: input.targetDate } : {}),
        hoursPerWeek,
        currentLevel,
        targetOutcome,
        durationWeeks,
        motivation,
        knowledgeMode,
        knownSkills: JSON.stringify(
          input.selfReportedKnowledge ? [input.selfReportedKnowledge, ...knownSkills] : knownSkills,
        ),
        matchConfidence: 0.99,
        generatedGraph: JSON.stringify(graphResult), // store the generated graph for roadmap generation
      },
    })

    return {
      goal,
      matchedTemplate: { title: `Personalized: ${input.title}`, domain: 'AI Generated Curriculum' },
      confidence: 0.99,
      message: `Generated a custom ${String(graphResult.skills.length)}-step curriculum tailored to your goal.`,
    }
  }

  async getDiagnosticForGoal(
    user: AuthenticatedUser,
    goalTitle: string,
    skills: {
      slug: string
      name: string
      description: string
      difficulty: number
      prerequisites?: string[]
    }[],
  ) {
    return this.diagnosticService.generateDiagnosticForGoal(user, goalTitle, skills)
  }

  async evaluateDiagnostic(
    userId: string,
    diagnosticId: string,
    answers: DiagnosticEvaluationItem[],
  ) {
    return this.diagnosticService.evaluateDiagnostic(userId, diagnosticId, answers)
  }

  async generateRoadmap(user: AuthenticatedUser, goalId: string) {
    const goal = await this.prisma.goal.findUnique({ where: { id: goalId } })
    const isOwner = goal?.userId === user.id
    if (!goal || !isOwner) {
      throw new NotFoundError('goal')
    }

    if (!goal.generatedGraph) {
      throw new ValidationError({ goal: 'Cannot generate roadmap without a generated graph.' })
    }

    const graphResult = parseGraphResult(goal.generatedGraph)

    const skills = graphResult.skills
    const relationships = graphResult.relationships
    const skillSlugs = skills.map((s) => s.slug)

    // 1. Build Multi-Dimensional Learner Knowledge Model
    const selfReported =
      typeof goal.knownSkills === 'string'
        ? goal.knownSkills
        : JSON.stringify(goal.knownSkills ?? '')
    const learnerModel = await this.learnerModelService.buildLearnerModel(
      user.id,
      skillSlugs,
      selfReported,
    )

    // 2. Deterministic Skill Gap & Prerequisite Analysis
    const durationWeeks = goal.durationWeeks ?? 12
    const hoursPerWeek = goal.hoursPerWeek
    const gapAnalysis = this.skillGapAnalyzer.analyzeGaps(
      skills,
      relationships,
      learnerModel,
      durationWeeks,
      hoursPerWeek,
    )

    // 3. Planner Agent: Group into pedagogical modules with week ranges, reasons, & milestones
    const plannerOutput = await this.plannerAgent.planPersonalizedRoadmap(user, {
      goal: goal.title,
      targetOutcome: goal.targetOutcome ?? goal.currentLevel,
      durationWeeks,
      hoursPerWeek,
      motivation: goal.motivation ?? 'Career',
      gapAnalysis,
      learnerModel,
    })

    // 4. Deterministic Pre-Persistence Validation Gate
    const validation = this.roadmapValidator.validateAndRepair(
      plannerOutput,
      gapAnalysis,
      goal.title,
    )
    const finalPlan = validation.repairedRoadmap
    const isFallback =
      (plannerOutput.isFallback ?? false) ||
      validation.warnings.some((w) => w.includes('Under-granularity'))

    // 5. Build Module Data & Attach Learning Resources (Videos, Notes, Quizzes, Practice, Projects) in parallel
    const domainInfo = this.domainAnalyzer.analyzeGoal(goal.title)

    const modulesData: RoadmapModuleData[] = []
    const roadmapSeenVideoUrls = new Set<string>()

    for (let mIdx = 0; mIdx < finalPlan.modules.length; mIdx++) {
      const mod = finalPlan.modules[mIdx]
      if (!mod) continue
      const items: RoadmapModuleData['items'] = []

      // Primary skill slug and matching skill for this module
      const primaryTopic = mod.topics[0]
      const primarySkillSlug =
        primaryTopic?.skillSlug && primaryTopic.skillSlug.length > 0 ? primaryTopic.skillSlug : null
      const matchingSkill = primarySkillSlug
        ? skills.find((s) => s.slug === primarySkillSlug)
        : undefined

      const hasWeakSkills = mod.topics.some((t) => {
        const gap = gapAnalysis.scheduledSkillsInDagOrder.find((s) => s.slug === t.skillSlug)
        return gap?.category === 'WEAK'
      })
      const modMinutes = Math.max(
        30,
        Math.round((mod.estimatedHours ? mod.estimatedHours : 2.0) * 60),
      )

      // 1. Fetch Candidate Instructional Videos (strictly English & >= 20 min)
      const resources = primarySkillSlug
        ? await this.resourceMatcher.getResourcesForSkill(
            primarySkillSlug,
            matchingSkill,
            mIdx + 1,
            goal.title,
            mod.title,
          )
        : []

      // Pick a candidate that hasn't been used anywhere in this roadmap yet
      let chosenVideo: MappedResourceItem | undefined = resources.find(
        (r) =>
          r.url &&
          (r.url.includes('youtube') || r.url.includes('youtu.be')) &&
          !roadmapSeenVideoUrls.has(r.url),
      )

      // If all candidates in resources were already used (or empty), resolve dedicated unique video for this module index
      if (!chosenVideo) {
        const topicVideo = resolveTopicVideo(
          goal.title || mod.title,
          mIdx + 1,
          mod.title,
          roadmapSeenVideoUrls,
        )
        const resource = await this.prisma.resource
          .upsert({
            where: {
              type_externalId: {
                type: 'YOUTUBE',
                externalId: `${topicVideo.id}-m${String(mIdx + 1)}`,
              },
            },
            update: {},
            create: {
              type: 'YOUTUBE',
              externalId: `${topicVideo.id}-m${String(mIdx + 1)}`,
              url: topicVideo.url,
              title: topicVideo.title,
              thumbnailUrl: topicVideo.thumbnailUrl,
              channelName: topicVideo.channel,
              durationSeconds: Math.max(1200, topicVideo.durationSec),
              viewCount: BigInt(500000),
              qualityScore: 0.95,
            },
          })
          .catch(() => null)

        chosenVideo = {
          id: resource?.id ?? topicVideo.id,
          title: topicVideo.title,
          url: topicVideo.url,
          thumbnailUrl: topicVideo.thumbnailUrl,
          channelName: topicVideo.channel,
          durationSeconds: Math.max(1200, topicVideo.durationSec),
          viewCount: 500000,
          coverageScore: 0.95,
          confidenceScore: 0.95,
          evidence: `Dedicated instructional lecture for Module ${String(mIdx + 1)}: ${mod.title}`,
        }
      }

      roadmapSeenVideoUrls.add(chosenVideo.url)

      const safeDurationSec = Math.max(
        1200,
        chosenVideo.durationSeconds > 0 ? chosenVideo.durationSeconds : modMinutes * 60,
      )
      const safeEstMinutes = Math.max(20, Math.ceil(safeDurationSec / 60))

      items.push({
        title: `Watch: ${chosenVideo.title}`,
        type: LearningItemType.VIDEO,
        estMinutes: safeEstMinutes,
        skillSlug: primarySkillSlug,
        isRequired: true,
        primaryResourceId: safeUuid(chosenVideo.id),
        completionCriteria: `Watch instructional video on ${mod.title} and capture core domain principles.`,
        reason: `Primary instructional lecture explaining ${mod.title}.`,
      })

      // 2. Synthesize Deep, Unique Study Notes for this specific Module & Phase
      const phaseNum =
        mod.phase?.match(/Phase\s*(\d+)/i)?.[1] ??
        String(Math.floor((mIdx / finalPlan.modules.length) * 4) + 1)
      const phaseLabel = mod.phase && mod.phase.length > 0 ? mod.phase : `Phase ${phaseNum}`

      const topicDetailedSections = mod.topics
        .map((t, tIdx) => {
          let domainExecutionGuidance = ''
          if (domainInfo.activityTone === 'SECURITY') {
            domainExecutionGuidance = `- **Practical Security Tooling & Commands**: Configuration parameters, CLI commands (e.g., flags, scripts, service handlers), and standard operational procedures for ${t.title}.\n- **Threat Vectors & Exploitation Mechanics**: Attack surface discovery, vulnerability vectors, payload delivery, and protocol interactions in ${t.title}.\n- **Hardening & Defensive Remediation**: Patching guidelines, principle of least privilege, input sanitization, and verification tests to remediate ${t.title}.`
          } else if (domainInfo.activityTone === 'DATA') {
            domainExecutionGuidance = `- **Relational Mechanics & Schema Design**: Entity integrity, primary/foreign keys, normalized schemas, and indexing strategies governing ${t.title}.\n- **SQL Query Syntax & Execution Plan**: Declarative clause structure (SELECT, JOIN, WHERE, GROUP BY, CTEs, Windowing), predicate pushdown, and execution plan optimization for ${t.title}.\n- **Edge Cases & Data Integrity**: Handling NULL logic, duplicate fan-outs, Cartesian risks, and transaction concurrency issues in ${t.title}.`
          } else if (domainInfo.activityTone === 'CODING') {
            domainExecutionGuidance = `- **System Architecture & Code Idioms**: Module contracts, design patterns, type definitions, and algorithmic structure for ${t.title}.\n- **Implementation Mechanics**: Step-by-step logic, state management, asynchronous control flow, and error propagation in ${t.title}.\n- **Defensive Engineering & Testing**: Unit test assertions, boundary condition handling, memory leak mitigation, and failure recovery for ${t.title}.`
          } else if (domainInfo.activityTone === 'CLINICAL') {
            domainExecutionGuidance = `- **Anatomical & Physiological Framework**: Structural anatomy, histological composition, and systemic homeostasis related to ${t.title}.\n- **Pathology & Diagnostic Indicators**: Clinical presentation, radiological imaging correlates, laboratory findings, and diagnostic algorithms for ${t.title}.\n- **Intervention & Case Management**: Standard clinical protocols, patient safety considerations, and evidence-based therapeutic interventions.`
          } else if (domainInfo.activityTone === 'BUSINESS') {
            domainExecutionGuidance = `- **Strategic Framework & Value Architecture**: Customer persona intent, market segmentation, and value proposition articulation for ${t.title}.\n- **Channel Mechanics & Funnel Optimization**: Inbound/outbound distribution, conversion rate levers, and attribution modeling for ${t.title}.\n- **Metrics & Unit Economics**: CAC, LTV, ROAS benchmarks, performance analytics, and diagnostic audit procedures.`
          } else {
            domainExecutionGuidance = `- **Operating Principles & Methodical Workflow**: Standard conventions, environmental requirements, and procedural steps for ${t.title}.\n- **Realistic Application Scenarios**: Hands-on drills, domain challenge walkthroughs, and iterative refinement techniques for ${t.title}.\n- **Quality Standards & Diagnostic Benchmarks**: Verification criteria, error diagnosis, and validation metrics for ${t.title}.`
          }

          return `### ${String(tIdx + 1)}. ${t.title}\n- **Core Conceptual Foundations**: Theoretical mental models, foundational terminology, and overarching principles of ${t.title}.\n${domainExecutionGuidance}\n- **Mastery Criteria**: ${t.completionCriteria || `Demonstrate end-to-end understanding and practical execution of ${t.title}.`}`
        })
        .join('\n\n')

      let phaseWorkflow = ''
      if (domainInfo.activityTone === 'SECURITY') {
        if (phaseNum === '1') {
          phaseWorkflow = `## Phase 1: Linux System Security & Network Protocol Foundations\n- OS Security Architecture: Linux filesystem hierarchy, user privileges, file permissions (chmod/chown), and SUID/SGID mechanics.\n- TCP/IP & Protocol Mechanics: 3-way handshakes (SYN, SYN-ACK, ACK), packet headers, subnetting, ARP, DNS, and ICMP diagnostics.\n- Packet Analysis: Capturing network traffic with Wireshark/tcpdump, filtering by port/protocol, and identifying anomalous handshakes.`
        } else if (phaseNum === '2') {
          phaseWorkflow = `## Phase 2: Active Reconnaissance, Port Scanning & Vulnerability Assessment\n- Reconnaissance Methodology: Passive OSINT footprinting vs active network scanning.\n- Nmap Scanning Pipeline: SYN stealth scans (-sS), service version detection (-sV), default scripts (-sC), and full-port coverage (-p-).\n- Vulnerability Assessment: Common Vulnerabilities and Exposures (CVE), CVSS scoring metrics, and identifying unpatched service exposures.`
        } else if (phaseNum === '3') {
          phaseWorkflow = `## Phase 3: Exploitation Mechanics, Web Security & Privilege Escalation\n- Web Application Pentesting: OWASP Top 10 vulnerabilities (SQLi, XSS, CSRF, IDOR, SSRF), and Burp Suite request interception/repeater.\n- Exploitation Frameworks: Metasploit msfconsole workflow, payload selection (meterpreter), multi-handler listeners, and msfvenom encoding.\n- Privilege Escalation: Linux sudo rights abuse, SUID binary exploitation, cron task tampering, and Windows service misconfigurations.`
        } else {
          phaseWorkflow = `## Phase 4: Active Directory Security, System Hardening & Capstone Assessment\n- Enterprise Domain Security: Active Directory architecture, Kerberos authentication (Kerberoasting, AS-REP roasting), and lateral movement.\n- Defensive Hardening & SIEM: Security Information and Event Management (SIEM) log correlation, host-based intrusion detection, and firewall egress filtering.\n- Professional Reporting: Executive summary authoring, technical proof-of-concept (PoC) documentation, and remediation roadmaps.`
        }
      } else if (domainInfo.activityTone === 'DATA') {
        if (phaseNum === '1') {
          phaseWorkflow = `## Phase 1: Foundational Data Modeling & Query Mechanics\n- Relational schema architecture: Entities, primary keys, foreign keys, and normalized attributes.\n- Core query lifecycle: Parser execution, table scan strategies, projection, and predicate filtering.\n- Practical syntax patterns: Explicit column aliasing, NULL-safe comparisons, and boolean logic with AND/OR.`
        } else if (phaseNum === '2') {
          phaseWorkflow = `## Phase 2: Multi-Table Joins & Group Aggregation Pipeline\n- Relational join algebra: INNER JOIN intersection, LEFT/RIGHT outer null preservation, and CROSS join Cartesian mechanics.\n- Data aggregation engine: GROUP BY grouping sets, aggregate functions (SUM, COUNT, AVG, MIN, MAX), and HAVING vs WHERE execution order.\n- Practical query design: Preventing unintended fan-outs in 1-to-many joins and handling duplicate records.`
        } else if (phaseNum === '3') {
          phaseWorkflow = `## Phase 3: Advanced Window Functions & CTE Pipelines\n- Common Table Expressions (CTEs): WITH syntax, modular query composition, and recursive hierarchies.\n- Analytical window functions: OVER (PARTITION BY ... ORDER BY ...), ROW_NUMBER, RANK, DENSE_RANK, and offset navigation (LEAD, LAG).\n- Frame specification: ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW vs RANGE semantics.`
        } else {
          phaseWorkflow = `## Phase 4: Query Optimization & Production Analytics\n- Query execution plan analysis: EXPLAIN ANALYZE profiling, cost metrics, and index scan vs sequential scan.\n- Indexing strategies: B-Tree indexing, composite key order, covered queries, and SARGable predicates.\n- End-to-end analytical case synthesis: Delivering scalable analytical reporting models on production-scale datasets.`
        }
      } else if (domainInfo.activityTone === 'CODING') {
        if (phaseNum === '1') {
          phaseWorkflow = `## Phase 1: Syntax Architecture & Program Control Flow\n- Variables, data primitives, memory layout, and type safety constraints.\n- Control structures: Deterministic branching, iterative loops, and boundary validations.\n- Modular function design: Pure functions, parameter signatures, and side-effect management.`
        } else if (phaseNum === '2') {
          phaseWorkflow = `## Phase 2: Object Models, Data Structures & Encapsulation\n- Object-oriented abstractions: Class contracts, interfaces, inheritance vs composition.\n- Core data structures: Array lists, hash maps, queues, and hierarchical node structures.\n- Defensive programming: Robust exception handling, custom error hierarchies, and invariants.`
        } else if (phaseNum === '3') {
          phaseWorkflow = `## Phase 3: Asynchronous Systems & Advanced Patterns\n- Asynchronous runtime mechanics: Event loops, promises/futures, and non-blocking I/O.\n- Design patterns: Factory, repository, strategy, and dependency injection lifecycles.\n- Memory management and algorithmic complexity optimization (Big-O analysis).`
        } else {
          phaseWorkflow = `## Phase 4: Production Architecture & System Integration\n- Modular system testing: Unit test coverage, integration testing, and mock assertions.\n- Performance profiling: CPU bottlenecks, memory leak diagnostics, and build optimization.\n- Production deployment considerations: Logging, error monitoring, and maintainable documentation.`
        }
      } else if (domainInfo.activityTone === 'CLINICAL') {
        if (phaseNum === '1') {
          phaseWorkflow = `## Phase 1: Anatomical Foundations & Tissue Organization\n- Structural relationships: Planes of section, directional terminology, and body cavities.\n- Histological taxonomy: Epithelial, connective, muscle, and neural tissue characteristics.\n- Cellular physiology: Membrane transport, action potentials, and homeostatic set points.`
        } else if (phaseNum === '2') {
          phaseWorkflow = `## Phase 2: Organ System Homeostasis & Physiological Regulation\n- Musculoskeletal biomechanics: Joint articulation, cross-bridge cycling, and neuromuscular junctions.\n- Cardiovascular hemodynamics: Cardiac cycle, stroke volume, pressure gradients, and systemic vascular resistance.\n- Respiratory exchange: Partial pressure gradients, alveolar ventilation, and gas transport mechanics.`
        } else if (phaseNum === '3') {
          phaseWorkflow = `## Phase 3: Pathophysiology & Advanced Clinical Diagnostics\n- Diagnostic imaging: Correlating X-Ray, CT, and MRI findings with structural lesions.\n- Laboratory indicators: Serum electrolytes, arterial blood gases, and hematologic biomarkers.\n- Disease etiology: Inflammatory cascades, ischemic injury, and compensation failures.`
        } else {
          phaseWorkflow = `## Phase 4: Clinical Therapeutics, Case Management & Capstone Review\n- Differential diagnosis: Algorithmic tree analysis and clinical risk stratification.\n- Evidence-based intervention: Pharmacologic mechanisms, surgical considerations, and monitoring.\n- Integrated clinical case vignette: Multidisciplinary synthesis and patient outcome review.`
        }
      } else if (domainInfo.activityTone === 'CREATIVE') {
        if (phaseNum === '1') {
          phaseWorkflow = `## Phase 1: Camera Mechanics, Optics & Exposure Triangle\n- Optical parameters: Sensor dimensions, focal length compression, and depth of field.\n- Exposure dynamics: Balancing aperture, shutter speed, and ISO signal-to-noise ratios.\n- Metering systems: Spot, center-weighted, and evaluative matrix exposure calibration.`
        } else if (phaseNum === '2') {
          phaseWorkflow = `## Phase 2: Compositional Grammar, Color Harmony & Subject Framing\n- Visual balance: Rule of thirds, golden ratio spirals, leading lines, and framing within frames.\n- Chromatic theory: Complementary palettes, color temperature (Kelvin), and tonal contrast.\n- Subject dynamics: Environmental portraiture, dynamic movement capture, and negative space.`
        } else if (phaseNum === '3') {
          phaseWorkflow = `## Phase 3: Dynamic Lighting, Shutter Artistry & RAW Processing\n- Light shaping: Softboxes, diffusion flags, rim lighting, and inverse-square falloff.\n- High-speed and long-exposure: ND filters, flash synchronization, and motion blur control.\n- Digital darkroom: Color grading curves, histogram clipping management, and RAW asset processing.`
        } else {
          phaseWorkflow = `## Phase 4: Portfolio Curation, Commercial Workflows & Exhibition\n- Visual storytelling: Sequenced photo essay curation, editorial briefs, and client deliverables.\n- Color management: sRGB vs AdobeRGB vs ProPhoto RGB, monitor profiling, and print proofing.\n- Capstone portfolio: Delivering a cohesive, gallery-grade creative series.`
        }
      } else if (domainInfo.activityTone === 'BUSINESS') {
        if (phaseNum === '1') {
          phaseWorkflow = `## Phase 1: Value Proposition, Target Demographics & Market Sizing\n- Market positioning: Value proposition articulation and target customer persona intent.\n- Total Addressable Market (TAM): SAM, SOM, and bottom-up customer valuation.\n- Competitive moat analysis: Porter's Five Forces and differentiation matrix.`
        } else if (phaseNum === '2') {
          phaseWorkflow = `## Phase 2: Inbound Funnels, Channel Economics & Conversion Optimization\n- Funnel architecture: Top-of-funnel discovery, mid-funnel consideration, and bottom-of-funnel closing.\n- Conversion rate optimization: Landing page A/B multivariate testing and friction audits.\n- Channel attribution: Multi-touch vs last-click attribution models.`
        } else if (phaseNum === '3') {
          phaseWorkflow = `## Phase 3: Attribution Modeling, Paid Acquisition & Unit Economics\n- Unit economics: Customer Acquisition Cost (CAC), Lifetime Value (LTV), and LTV/CAC ratios.\n- Paid acquisition scaling: Ad creative iteration, lookalike audiences, and ROAS benchmarks.\n- Cohort analytics: Retention decay curves, net revenue retention (NRR), and churn diagnosis.`
        } else {
          phaseWorkflow = `## Phase 4: Retention Loops, Scaled Operations & Executive Capstone Pitch\n- Virality & referral loops: K-factor mechanics and product-led growth (PLG) vectors.\n- Financial modeling: Pro-forma P&L statements, burn rate projections, and runway analysis.\n- Executive capstone: Comprehensive go-to-market strategic deck presentation.`
        }
      } else {
        if (phaseNum === '1') {
          phaseWorkflow = `## Phase 1: Foundational Architecture & Core Terminology\n- Essential mental models: Terminology, conceptual foundations, and environmental prerequisites.\n- Standard workflows: Environment setup, configuration best practices, and baseline conventions.\n- Foundational validation: Syntax checks, setup verification, and baseline drills.`
        } else if (phaseNum === '2') {
          phaseWorkflow = `## Phase 2: Core Practical Protocols & Hands-on Implementation\n- Procedural workflows: Structured step-by-step implementation and real-world execution drills.\n- State and data management: Operational flow, component interaction, and validation checks.\n- Error isolation: Identifying standard operational friction points and troubleshooting.`
        } else if (phaseNum === '3') {
          phaseWorkflow = `## Phase 3: Advanced Optimization, Edge Cases & Troubleshooting\n- Advanced paradigms: Complex configurations, boundary conditions, and performance tuning.\n- Diagnostic benchmarking: Failure diagnostics, profiling tools, and defensive hardening.\n- System scalability: Concurrency, resource efficiency, and resiliency patterns.`
        } else {
          phaseWorkflow = `## Phase 4: Production Standards, Quality Assurance & Capstone Synthesis\n- Production readiness: Quality benchmarks, diagnostic evaluation standards, and audit checklists.\n- Maintenance and monitoring: Documentation standards, incident response, and continuous refinement.\n- Capstone assessment: Synthesizing end-to-end competency across all domain challenges.`
        }
      }

      const notesContent = `# Comprehensive Study Guide: ${mod.title}\n\n## 1. Overview & Pedagogical Scope\n**Phase Context**: ${phaseLabel}\n${mod.description}\n\n## 2. Core Concepts & Topics\n${topicDetailedSections}\n\n${phaseWorkflow}\n\n## 3. Common Pitfalls & Antipatterns to Avoid\n- Misunderstanding foundational assumptions or skipping prerequisite validation.\n- Overcomplicating straightforward implementations; prioritize clarity and correctness.\n- Inadequate edge-case testing before submitting solutions for assessment.\n\n## 4. Mastery Verification Checklist\n- [ ] Able to define and explain the core mechanisms of ${mod.title} from memory.\n- [ ] Successfully implement the primary workflows and solve domain challenge scenarios.\n- [ ] Confident diagnosing common failure modes and verifying results against expected output schemas.`

      let studyNotesTitle = `${phaseLabel} Study Guide: ${mod.title}`
      if (domainInfo.activityTone === 'CLINICAL') {
        studyNotesTitle = `${phaseLabel} Clinical Guide: ${mod.title}`
      } else if (domainInfo.activityTone === 'CREATIVE') {
        studyNotesTitle = `${phaseLabel} Visual Guide: ${mod.title}`
      } else if (domainInfo.activityTone === 'BUSINESS') {
        studyNotesTitle = `${phaseLabel} Strategic Framework: ${mod.title}`
      } else if (domainInfo.activityTone === 'DATA') {
        studyNotesTitle = `${phaseLabel} Query & Schema Guide: ${mod.title}`
      } else if (domainInfo.activityTone === 'SECURITY') {
        studyNotesTitle = `${phaseLabel} Security Manual: ${mod.title}`
      }

      let notesResourceId: string | null = null
      if (primarySkillSlug) {
        const notesResource = await this.prisma.resource.create({
          data: {
            type: 'ARTICLE',
            externalId: `notes-${primarySkillSlug}-${String(Date.now())}-${String(mIdx)}-${Math.random().toString(36).substring(2, 7)}`,
            url: `internal://notes/${primarySkillSlug}`,
            title: studyNotesTitle,
            description: notesContent,
          },
        })
        notesResourceId = notesResource.id
      }

      items.push({
        title: studyNotesTitle,
        type: LearningItemType.ARTICLE,
        estMinutes: Math.max(15, Math.round(modMinutes * 0.2)),
        skillSlug: primarySkillSlug,
        isRequired: true,
        primaryResourceId: safeUuid(notesResourceId),
        completionCriteria: `Review synthesis guide and master foundational definitions and frameworks of ${mod.title}.`,
        reason: `Structured domain guide reviewing essential formulations of ${mod.title}.`,
      })

      // 3. Hands-on Practice Activity (unique to this module topic & phase)
      const practiceTitle = `Interactive Lab: Mastering ${mod.title}`
      let practiceCompletion = `Complete hands-on exercise implementing ${mod.title}. Test edge cases, verify output schemas, and optimize performance.`
      if (domainInfo.activityTone === 'SECURITY') {
        practiceCompletion = `Execute hands-on security assessment drills in isolated lab environment: configure tools, perform target analysis, exploit verified test vectors, and document findings for ${mod.title}.`
      } else if (domainInfo.activityTone === 'DATA') {
        practiceCompletion = `Author, test, and optimize SQL queries against relational datasets demonstrating mastery of ${mod.title}.`
      } else if (domainInfo.activityTone === 'CODING') {
        practiceCompletion = `Implement working code solutions, test edge cases, and ensure clean execution for ${mod.title}.`
      } else if (domainInfo.activityTone === 'CLINICAL') {
        practiceCompletion = `Examine anatomical structures, diagnose patient case vignettes, and document clinical correlates for ${mod.title}.`
      } else if (domainInfo.activityTone === 'CREATIVE') {
        practiceCompletion = `Execute practical visual assignment applying composition, exposure settings, and technique for ${mod.title}.`
      } else if (domainInfo.activityTone === 'BUSINESS') {
        practiceCompletion = `Build targeted campaign assets, persona funnel models, or conversion calculations for ${mod.title}.`
      }

      items.push({
        title: practiceTitle,
        type: LearningItemType.EXERCISE,
        estMinutes: Math.max(20, Math.round(modMinutes * 0.35)),
        skillSlug: primarySkillSlug,
        isRequired: true,
        primaryResourceId: null,
        completionCriteria: practiceCompletion,
        reason: `Practical problem-solving to build muscle memory and verify application skills for ${mod.title}.`,
      })

      // 4. Formative Module Mastery Check Quiz (unique to this module topic)
      const quizTitle = `Mastery Checkpoint Assessment: ${mod.title}`
      items.push({
        title: quizTitle,
        type: LearningItemType.QUIZ,
        estMinutes: Math.max(15, Math.round(modMinutes * 0.15)),
        skillSlug: primarySkillSlug,
        isRequired: true,
        primaryResourceId: null,
        completionCriteria: `Score >=75% on diagnostic assessment validating comprehension, syntax, and problem-solving for ${mod.title}.`,
        reason: `Formative evaluation testing comprehension and retention of ${mod.title}.`,
      })

      // 5. Targeted Gap Remediation (for weak skills) or Capstone Project Milestone
      if (hasWeakSkills) {
        items.push({
          title: `Targeted Gap Remediation: ${mod.title}`,
          type: LearningItemType.REVISION,
          estMinutes: Math.max(15, Math.round(modMinutes * 0.15)),
          skillSlug: primarySkillSlug,
          isRequired: true,
          primaryResourceId: null,
          completionCriteria: `Work through targeted diagnostic remediation examples to resolve prerequisite weakness in ${mod.title}.`,
          reason: `Specialized reinforcement drills addressing diagnostic weaknesses in ${mod.title}.`,
        })
      } else if (mod.priority === 'HIGH' || mIdx >= finalPlan.modules.length - 2) {
        let projectTitle = `Applied Project Milestone: ${mod.title}`
        let projectCompletion = `Build a working component or practical milestone demonstrating mastery of ${mod.title}.`

        if (domainInfo.activityTone === 'SECURITY') {
          projectTitle = `Penetration Testing Lab Milestone: ${mod.title}`
          projectCompletion = `Conduct end-to-end simulated security assessment, document verified proof-of-concept exploits, and author executive remediation report for ${mod.title}.`
        } else if (domainInfo.activityTone === 'CLINICAL') {
          projectTitle = `Clinical Case Correlation Study: ${mod.title}`
          projectCompletion = `Synthesize multi-organ clinical findings and diagnostic case correlations for ${mod.title}.`
        } else if (domainInfo.activityTone === 'CREATIVE') {
          projectTitle = `Creative Portfolio Milestone: ${mod.title}`
          projectCompletion = `Curate and produce a high-resolution, edited portfolio showcase demonstrating mastery of ${mod.title}.`
        } else if (domainInfo.activityTone === 'BUSINESS') {
          projectTitle = `Multi-Channel Growth Campaign Launch: ${mod.title}`
          projectCompletion = `Design, budget, and present an end-to-end measurable campaign plan for ${mod.title}.`
        } else if (domainInfo.activityTone === 'DATA') {
          projectTitle = `End-to-End Analytical Case Study: ${mod.title}`
          projectCompletion = `Deliver comprehensive analytical report and query pipeline analyzing real-world datasets for ${mod.title}.`
        }

        items.push({
          title: projectTitle,
          type: LearningItemType.PROJECT,
          estMinutes: Math.max(25, Math.round(modMinutes * 0.2)),
          skillSlug: primarySkillSlug,
          isRequired: false,
          primaryResourceId: null,
          completionCriteria: projectCompletion,
          reason: `Capstone-oriented synthesis applying ${mod.title} to realistic problem scenarios.`,
        })
      }

      const phasePrefix = mod.phase
        ? mod.phase.includes(':')
          ? mod.phase.split(':')[0]
          : mod.phase
        : null
      const formattedTitle =
        phasePrefix && !mod.title.toLowerCase().startsWith('phase')
          ? `${phasePrefix} • Module ${String(mIdx + 1)} — ${mod.title}`
          : mod.title

      modulesData.push({
        title: formattedTitle,
        description: mod.description,
        reason: mod.reason,
        estimatedHours: mod.estimatedHours,
        weekStart: mod.weekStart,
        weekEnd: mod.weekEnd,
        priority: mod.priority,
        orderIndex: mIdx + 1,
        items,
      })
    }

    const totalHours = finalPlan.totalHours
      ? finalPlan.totalHours
      : Number(
          (
            modulesData.reduce(
              (acc, m) => acc + m.items.reduce((sum, it) => sum + it.estMinutes, 0),
              0,
            ) / 60
          ).toFixed(1),
        )

    const roadmap = await this.prisma.roadmap.create({
      data: {
        userId: user.id,
        goalId: goal.id,
        title: finalPlan.title || goal.title,
        domain: graphResult.skills[0]?.domain ?? 'General',
        status: 'ACTIVE',
        totalHours,
        completedHours: 0,
        durationWeeks,
        skippedTopics: JSON.stringify(finalPlan.skippedTopics),
        prerequisites: JSON.stringify({
          isFallback,
          createdAt: new Date().toISOString(),
        }),
        modules: {
          create: modulesData.map((m) => ({
            title: m.title,
            description: m.description,
            reason: m.reason ?? null,
            estimatedHours: m.estimatedHours ?? 0,
            weekStart: m.weekStart ?? 1,
            weekEnd: m.weekEnd ?? 1,
            priority: m.priority ?? 'MEDIUM',
            orderIndex: m.orderIndex,
            isUnlocked: m.orderIndex === 1,
            isCompleted: false,
            items: {
              create: m.items.map((item, itemIdx) => ({
                title: item.title,
                type: item.type,
                estMinutes: item.estMinutes,
                estimatedMinutes: item.estMinutes,
                skillSlug: item.skillSlug ?? 'general',
                isRequired: item.isRequired,
                isCompleted: false,
                orderIndex: itemIdx + 1,
                primaryResourceId: item.primaryResourceId,
                completionCriteria: item.completionCriteria ?? null,
                reason: item.reason ?? null,
              })),
            },
          })),
        },
      },
      include: {
        modules: {
          include: {
            items: {
              include: { primaryResource: true },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
      },
    })

    if (isFallback) {
      this.scheduleRoadmapRefinement(roadmap.id, user, goal.id, durationWeeks, hoursPerWeek)
    }

    return { ...roadmap, isFallback }
  }

  async getRoadmap(userId: string, roadmapId: string) {
    const roadmap = await this.prisma.roadmap.findUnique({
      where: { id: roadmapId },
      include: {
        modules: {
          include: {
            items: {
              include: { primaryResource: true },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
        adaptationLogs: {
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!roadmap) {
      throw new NotFoundError('roadmap')
    }

    const isOwner = roadmap.userId === userId
    if (!isOwner) {
      throw new NotFoundError('roadmap')
    }

    const prereqs = parsePrerequisites(roadmap.prerequisites, true)
    const isFallback = Boolean(prereqs.isFallback)

    return { ...roadmap, isFallback }
  }

  async selectActiveRoadmap(userId: string, roadmapId: string) {
    const roadmap = await this.prisma.roadmap.findUnique({
      where: { id: roadmapId },
    })
    if (!roadmap) {
      throw new NotFoundError('roadmap')
    }

    const isOwner = roadmap.userId === userId
    if (!isOwner) {
      throw new NotFoundError('roadmap')
    }

    return this.prisma.roadmap.update({
      where: { id: roadmapId },
      data: {
        status: 'ACTIVE',
        updatedAt: new Date(),
      },
    })
  }

  async listUserRoadmaps(userId: string) {
    return this.prisma.roadmap.findMany({
      where: { userId },
      include: {
        modules: {
          include: {
            items: {
              include: { primaryResource: true },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  async updateProgress(userId: string, input: ProgressUpdateInput) {
    const item = await this.prisma.learningItem.findUnique({
      where: { id: input.learningItemId },
      include: { module: { include: { roadmap: true } } },
    })

    if (!item || item.module.roadmap.userId !== userId) {
      throw new NotFoundError('learning item')
    }

    const isCompleted =
      input.progressPercent >= 90 ||
      (item.type === LearningItemType.QUIZ && input.progressPercent >= 70)

    const record = await this.prisma.progressRecord.upsert({
      where: {
        userId_learningItemId: {
          userId,
          learningItemId: input.learningItemId,
        },
      },
      update: {
        progressPercent: input.progressPercent,
        status: isCompleted ? 'COMPLETED' : 'IN_PROGRESS',
      },
      create: {
        userId,
        roadmapId: item.module.roadmapId,
        learningItemId: input.learningItemId,
        progressPercent: input.progressPercent,
        status: isCompleted ? 'COMPLETED' : 'IN_PROGRESS',
      },
    })

    if (isCompleted) {
      // 1. Record evidence for SkillMasteryService & Learner Model
      const skillSlug = item.skillSlug || item.module.skillSlug
      if (skillSlug) {
        try {
          const evidence =
            item.type === LearningItemType.QUIZ
              ? { quizScore: input.progressPercent, trigger: 'QUIZ_SUBMIT' }
              : { contentScore: 100, trigger: 'LESSON_COMPLETE' }
          await this.masteryService.recordEvidence(userId, skillSlug, evidence)
        } catch {
          // Non-blocking for unmapped skill slugs
        }
      }

      // 2. Record daily study minutes and activity count for Analytics
      try {
        const minutes = Math.max(5, item.estMinutes || item.estimatedMinutes || 15)
        const actType = item.type === LearningItemType.QUIZ ? 'quiz' : 'lesson'
        await this.dailyStatsService.recordActivity(userId, minutes, actType)
      } catch {
        // Non-blocking
      }
    }

    if (isCompleted && !item.isCompleted) {
      await this.prisma.learningItem.update({
        where: { id: item.id },
        data: { isCompleted: true },
      })

      const moduleItems = await this.prisma.learningItem.findMany({
        where: { moduleId: item.moduleId },
      })

      const allRequiredCompleted = moduleItems
        .filter((i) => i.isRequired)
        .every((i) => i.id === item.id || i.isCompleted)

      if (allRequiredCompleted) {
        await this.prisma.roadmapModule.update({
          where: { id: item.moduleId },
          data: { isCompleted: true },
        })

        const currentModule = item.module
        const nextModule = await this.prisma.roadmapModule.findFirst({
          where: {
            roadmapId: currentModule.roadmapId,
            orderIndex: currentModule.orderIndex + 1,
          },
        })

        if (nextModule) {
          await this.prisma.roadmapModule.update({
            where: { id: nextModule.id },
            data: { isUnlocked: true },
          })
        }
      }
    }

    return record
  }

  async triggerAdaptation(
    userId: string,
    roadmapId: string,
    reason: string,
    changes: Record<string, unknown>,
  ) {
    const roadmap = await this.prisma.roadmap.findUnique({ where: { id: roadmapId } })
    if (roadmap?.userId !== userId) {
      throw new NotFoundError('roadmap')
    }

    const log = await this.prisma.adaptationLog.create({
      data: {
        roadmapId,
        userId,
        trigger: reason || 'USER_REQUEST',
        reason,
        changes: JSON.stringify(changes),
      },
    })

    return log
  }

  async deleteRoadmap(
    userId: string,
    roadmapId: string,
  ): Promise<{ success: boolean; id: string }> {
    const roadmap = await this.prisma.roadmap.findUnique({
      where: { id: roadmapId },
      include: {
        modules: {
          include: {
            items: true,
          },
        },
        goal: true,
      },
    })

    if (!roadmap) {
      throw new NotFoundError('roadmap')
    }

    const isOwner = roadmap.userId === userId

    if (!isOwner) {
      throw new ForbiddenError('You can only delete your own roadmaps.')
    }

    const targetUserId = roadmap.userId
    const userIdsToClean = Array.from(new Set([userId, targetUserId]))
    const goalId = roadmap.goalId
    const itemIds = roadmap.modules.flatMap((m) => m.items.map((i) => i.id))

    // 1. Delete workspace items created by this user tied to this course's learning items
    if (itemIds.length > 0) {
      for (const uid of userIdsToClean) {
        await this.prisma.note
          .deleteMany({
            where: { userId: uid, itemId: { in: itemIds } },
          })
          .catch(() => null)

        await this.prisma.highlight
          .deleteMany({
            where: { userId: uid, itemId: { in: itemIds } },
          })
          .catch(() => null)

        await this.prisma.snippet
          .deleteMany({
            where: { userId: uid, itemId: { in: itemIds } },
          })
          .catch(() => null)

        await this.prisma.whiteboard
          .deleteMany({
            where: { userId: uid, itemId: { in: itemIds } },
          })
          .catch(() => null)

        await this.prisma.tutorSession
          .deleteMany({
            where: { userId: uid, learningItemId: { in: itemIds } },
          })
          .catch(() => null)

        await this.prisma.resourceSelectionLog
          .deleteMany({
            where: { userId: uid, learningItemId: { in: itemIds } },
          })
          .catch(() => null)
      }
    }

    // 2. Delete progress records for this roadmap and its learning items
    for (const uid of userIdsToClean) {
      await this.prisma.progressRecord
        .deleteMany({
          where: {
            userId: uid,
            OR: [
              { roadmapId },
              ...(itemIds.length > 0 ? [{ learningItemId: { in: itemIds } }] : []),
            ],
          },
        })
        .catch(() => null)
    }

    // 3. Clean up skills and learner model competencies exclusive to this course
    const courseSkillSlugs = new Set<string>()
    if (roadmap.targetSkillSlug) {
      courseSkillSlugs.add(roadmap.targetSkillSlug.toLowerCase().trim())
    }
    for (const mod of roadmap.modules) {
      if (mod.skillSlug) {
        courseSkillSlugs.add(mod.skillSlug.toLowerCase().trim())
      }
      for (const item of mod.items) {
        if (item.skillSlug) {
          courseSkillSlugs.add(item.skillSlug.toLowerCase().trim())
        }
      }
    }

    // Find skills used in other roadmaps of this user to preserve them
    const otherRoadmaps = await this.prisma.roadmap.findMany({
      where: {
        userId: { in: userIdsToClean },
        id: { not: roadmapId },
      },
      include: {
        modules: {
          include: {
            items: true,
          },
        },
      },
    })

    const preservedSkillSlugs = new Set<string>()
    for (const other of otherRoadmaps) {
      if (other.targetSkillSlug) {
        preservedSkillSlugs.add(other.targetSkillSlug.toLowerCase().trim())
      }
      for (const mod of other.modules) {
        if (mod.skillSlug) {
          preservedSkillSlugs.add(mod.skillSlug.toLowerCase().trim())
        }
        for (const item of mod.items) {
          if (item.skillSlug) {
            preservedSkillSlugs.add(item.skillSlug.toLowerCase().trim())
          }
        }
      }
    }

    // Identify exclusive skill slugs (those NOT used in other active courses)
    const exclusiveSkillSlugs = Array.from(courseSkillSlugs).filter(
      (slug) => Boolean(slug) && !preservedSkillSlugs.has(slug),
    )

    if (exclusiveSkillSlugs.length > 0) {
      const exclusiveSkills = await this.prisma.skill.findMany({
        where: {
          slug: { in: exclusiveSkillSlugs },
        },
        select: { id: true, slug: true },
      })
      const exclusiveSkillIds = exclusiveSkills.map((s) => s.id)

      if (exclusiveSkillIds.length > 0) {
        for (const uid of userIdsToClean) {
          // Remove UserSkillState for this user (Learner Model)
          await this.prisma.userSkillState
            .deleteMany({
              where: {
                userId: uid,
                skillId: { in: exclusiveSkillIds },
              },
            })
            .catch(() => null)

          // Remove SkillMastery for this user (Analytics Engine)
          await this.prisma.skillMastery
            .deleteMany({
              where: {
                userId: uid,
                skillId: { in: exclusiveSkillIds },
              },
            })
            .catch(() => null)

          // Remove MasterySnapshot for this user
          await this.prisma.masterySnapshot
            .deleteMany({
              where: {
                userId: uid,
                skillId: { in: exclusiveSkillIds },
              },
            })
            .catch(() => null)
        }
      }

      // Remove quiz attempts for quizzes associated with exclusive skills
      const exclusiveQuizzes = await this.prisma.quiz.findMany({
        where: {
          skillSlug: { in: exclusiveSkillSlugs },
        },
        select: { id: true },
      })
      const quizIds = exclusiveQuizzes.map((q) => q.id)
      if (quizIds.length > 0) {
        for (const uid of userIdsToClean) {
          await this.prisma.quizAttempt
            .deleteMany({
              where: {
                userId: uid,
                quizId: { in: quizIds },
              },
            })
            .catch(() => null)
        }
      }

      // Clean up weekly reports for these users so exclusive skills don't linger
      for (const uid of userIdsToClean) {
        const reports = await this.prisma.weeklyReport.findMany({
          where: { userId: uid },
        })
        for (const rep of reports) {
          const filterFn = (items: string[]) =>
            items.filter(
              (name) =>
                !exclusiveSkillSlugs.some(
                  (slug) =>
                    name.toLowerCase().includes(slug) ||
                    slug.includes(name.toLowerCase().replace(/[^a-z0-9]/g, '-')),
                ),
            )
          const updatedLearned = filterFn(rep.skillsLearned)
          const updatedImproved = filterFn(rep.skillsImproved)
          const updatedFocus = filterFn(rep.focusNextWeek)

          if (
            updatedLearned.length !== rep.skillsLearned.length ||
            updatedFocus.length !== rep.focusNextWeek.length
          ) {
            await this.prisma.weeklyReport
              .update({
                where: { id: rep.id },
                data: {
                  skillsLearned: updatedLearned,
                  skillsImproved: updatedImproved,
                  focusNextWeek: updatedFocus,
                },
              })
              .catch(() => null)
          }
        }
      }
    }

    // 4. Delete the roadmap (cascades to modules, learning items, adaptation logs)
    await this.prisma.roadmap.delete({
      where: { id: roadmapId },
    })

    // 5. Clean up goal if no other roadmaps use it
    if (goalId) {
      const remainingRoadmapsWithGoal = await this.prisma.roadmap.count({
        where: { goalId },
      })
      if (remainingRoadmapsWithGoal === 0) {
        await this.prisma.goal.delete({ where: { id: goalId } }).catch(() => null)
      }
    }

    return { success: true, id: roadmapId }
  }

  /**
   * Helper to build structured module data and pedagogical learning items.
   */
  private async buildModulesData(
    finalPlan: PlannerOutput,
    skills: GeneratedSkillItem[],
    gapAnalysis: SkillGapAnalysisResult,
    goalTitle: string,
    domainInfo: DomainAnalysis,
  ): Promise<{ modulesData: RoadmapModuleData[]; totalHours: number }> {
    const modulesData: RoadmapModuleData[] = []
    const roadmapSeenVideoUrls = new Set<string>()

    for (let mIdx = 0; mIdx < finalPlan.modules.length; mIdx++) {
      const mod = finalPlan.modules[mIdx]
      if (!mod) continue
      const items: RoadmapModuleData['items'] = []

      const primaryTopic = mod.topics[0]
      const primarySkillSlug =
        primaryTopic?.skillSlug && primaryTopic.skillSlug.length > 0 ? primaryTopic.skillSlug : null
      const matchingSkill = primarySkillSlug
        ? skills.find((s) => s.slug === primarySkillSlug)
        : undefined

      const hasWeakSkills = mod.topics.some((t) => {
        const gap = gapAnalysis.scheduledSkillsInDagOrder.find((s) => s.slug === t.skillSlug)
        return gap?.category === 'WEAK'
      })
      const modMinutes = Math.max(
        30,
        Math.round((mod.estimatedHours ? mod.estimatedHours : 2.0) * 60),
      )

      // 1. Fetch Candidate Instructional Videos
      const resources = primarySkillSlug
        ? await this.resourceMatcher.getResourcesForSkill(
            primarySkillSlug,
            matchingSkill,
            mIdx + 1,
            goalTitle,
            mod.title,
          )
        : []

      let chosenVideo: MappedResourceItem | undefined = resources.find(
        (r) =>
          r.url &&
          (r.url.includes('youtube') || r.url.includes('youtu.be')) &&
          !roadmapSeenVideoUrls.has(r.url),
      )

      if (!chosenVideo) {
        const topicVideo = resolveTopicVideo(
          goalTitle || mod.title,
          mIdx + 1,
          mod.title,
          roadmapSeenVideoUrls,
        )
        const resource = await this.prisma.resource
          .upsert({
            where: {
              type_externalId: {
                type: 'YOUTUBE',
                externalId: `${topicVideo.id}-m${String(mIdx + 1)}`,
              },
            },
            update: {},
            create: {
              type: 'YOUTUBE',
              externalId: `${topicVideo.id}-m${String(mIdx + 1)}`,
              url: topicVideo.url,
              title: topicVideo.title,
              thumbnailUrl: topicVideo.thumbnailUrl,
              channelName: topicVideo.channel,
              durationSeconds: Math.max(1200, topicVideo.durationSec),
              viewCount: BigInt(500000),
              qualityScore: 0.95,
            },
          })
          .catch(() => null)

        chosenVideo = {
          id: resource?.id ?? topicVideo.id,
          title: topicVideo.title,
          url: topicVideo.url,
          thumbnailUrl: topicVideo.thumbnailUrl,
          channelName: topicVideo.channel,
          durationSeconds: Math.max(1200, topicVideo.durationSec),
          viewCount: 500000,
          coverageScore: 0.95,
          confidenceScore: 0.95,
          evidence: `Dedicated instructional lecture for Module ${String(mIdx + 1)}: ${mod.title}`,
        }
      }

      roadmapSeenVideoUrls.add(chosenVideo.url)

      const safeDurationSec = Math.max(
        1200,
        chosenVideo.durationSeconds > 0 ? chosenVideo.durationSeconds : modMinutes * 60,
      )
      const safeEstMinutes = Math.max(20, Math.ceil(safeDurationSec / 60))

      items.push({
        title: `Watch: ${chosenVideo.title}`,
        type: LearningItemType.VIDEO,
        estMinutes: safeEstMinutes,
        skillSlug: primarySkillSlug,
        isRequired: true,
        primaryResourceId: safeUuid(chosenVideo.id),
        completionCriteria: `Watch instructional video on ${mod.title} and capture core domain principles.`,
        reason: `Primary instructional lecture explaining ${mod.title}.`,
      })

      // 2. Synthesize Deep Study Notes
      const phaseNum =
        mod.phase?.match(/Phase\s*(\d+)/i)?.[1] ??
        String(Math.floor((mIdx / finalPlan.modules.length) * 4) + 1)
      const phaseLabel = mod.phase && mod.phase.length > 0 ? mod.phase : `Phase ${phaseNum}`

      const topicDetailedSections = mod.topics
        .map((t, tIdx) => {
          let domainExecutionGuidance = ''
          if (domainInfo.activityTone === 'SECURITY') {
            domainExecutionGuidance = `- **Practical Security Tooling & Commands**: Configuration parameters, CLI commands, and standard operational procedures for ${t.title}.\n- **Threat Vectors & Exploitation Mechanics**: Attack surface discovery, vulnerability vectors, and payload delivery in ${t.title}.\n- **Hardening & Defensive Remediation**: Patching guidelines, principle of least privilege, and verification tests for ${t.title}.`
          } else if (domainInfo.activityTone === 'DATA') {
            domainExecutionGuidance = `- **Relational Mechanics & Schema Design**: Entity integrity, primary/foreign keys, normalized schemas, and indexing strategies for ${t.title}.\n- **SQL Query Syntax & Execution Plan**: Declarative clause structure, predicate pushdown, and execution plan optimization for ${t.title}.\n- **Edge Cases & Data Integrity**: Handling NULL logic, duplicate fan-outs, and transaction concurrency issues in ${t.title}.`
          } else if (domainInfo.activityTone === 'CODING') {
            domainExecutionGuidance = `- **System Architecture & Code Idioms**: Module contracts, design patterns, type definitions, and algorithmic structure for ${t.title}.\n- **Implementation Mechanics**: Step-by-step logic, state management, asynchronous control flow, and error propagation in ${t.title}.\n- **Defensive Engineering & Testing**: Unit test assertions, boundary condition handling, and failure recovery for ${t.title}.`
          } else if (domainInfo.activityTone === 'CLINICAL') {
            domainExecutionGuidance = `- **Anatomical Topography & Structural Relations**: Spatial geometry, directional relations, organ boundaries, and tissue architecture for ${t.title}.\n- **Physiological Homeostasis & Pathway Mechanics**: Receptor feedback loops, biochemical signaling, and functional equilibrium in ${t.title}.\n- **Clinical Signs & Pathological Manifestations**: Physical signs, symptom presentations, and clinical differentials for ${t.title}.`
          } else if (domainInfo.activityTone === 'CREATIVE') {
            domainExecutionGuidance = `- **Visual Composition & Spatial Balance**: Geometric framing, visual tension, focal weighting, and perspective geometry for ${t.title}.\n- **Craft Mechanics & Technical Settings**: Equipment configurations, sensory palettes, and tactile workflows for ${t.title}.\n- **Aesthetic Refinement & Output Criteria**: Critique standards and creative polish benchmarks for ${t.title}.`
          } else if (domainInfo.activityTone === 'BUSINESS') {
            domainExecutionGuidance = `- **Market Fundamentals & Unit Economics**: Market size calculations, CAC/LTV dynamics, and financial models for ${t.title}.\n- **Execution Framework & Tactical Playbook**: Step-by-step playbooks, channel execution, and resource allocation in ${t.title}.\n- **KPIs & Diagnostic Analytics**: North Star metrics, leading indicators, and ROI measurement for ${t.title}.`
          } else {
            domainExecutionGuidance = `- **Foundational Mental Models**: First principles, core definitions, and cognitive frameworks for ${t.title}.\n- **Systematic Implementation**: Step-by-step process, standard workflows, and key conventions for ${t.title}.\n- **Verification & Diagnostic Analysis**: Error identification and diagnostic criteria for ${t.title}.`
          }

          return `#### ${String(tIdx + 1)}. ${t.title}
- **Pedagogical Objective**: ${t.reason}
- **Competency Benchmark**: ${t.completionCriteria}
- **Estimated Study Time**: ${String(t.estimatedHours)} learning hours

${domainExecutionGuidance}`
        })
        .join('\n\n')

      const customStudyNotesMarkdown = `# ${mod.title}
*Curriculum Phase: ${phaseLabel} | Estimated Time: ${String(mod.estimatedHours)} Hours | Recommended Priority: ${mod.priority}*

## Executive Overview
${mod.description}

### Pedagogical Justification
${mod.reason}

## Topic-by-Topic Comprehensive Breakdown
${topicDetailedSections}

## Verified Knowledge Checklist & Diagnostic Verification
- [ ] Articulate the core architectural principles of **${mod.title}** without reference materials.
- [ ] Solve domain problems using the technical patterns established in this module.
- [ ] Complete the practical lab exercise and score >=75% on the module checkpoint assessment.`

      const studyNotesTitle = `Deep Study Notes: ${mod.title}`
      const notesSlug = `notes-${goalTitle.toLowerCase().replace(/[^a-z0-9]/g, '-')}-m${String(mIdx + 1)}`
      const notesResource = await this.prisma.resource
        .upsert({
          where: {
            type_externalId: {
              type: 'ARTICLE',
              externalId: notesSlug,
            },
          },
          update: {
            title: studyNotesTitle,
            description: customStudyNotesMarkdown,
          },
          create: {
            type: 'ARTICLE',
            externalId: notesSlug,
            url: `internal://notes/${notesSlug}`,
            title: studyNotesTitle,
            description: customStudyNotesMarkdown,
            channelName: 'Lumora Curriculum Engine',
            durationSeconds: Math.max(900, Math.round(modMinutes * 0.25 * 60)),
            qualityScore: 0.98,
          },
        })
        .catch(() => null)

      const notesResourceId =
        notesResource?.id ?? `00000000-0000-4000-8000-${String(mIdx + 1).padStart(12, '0')}`

      items.push({
        title: studyNotesTitle,
        type: LearningItemType.ARTICLE,
        estMinutes: Math.max(15, Math.round(modMinutes * 0.2)),
        skillSlug: primarySkillSlug,
        isRequired: true,
        primaryResourceId: safeUuid(notesResourceId),
        completionCriteria: `Review synthesis guide and master foundational definitions of ${mod.title}.`,
        reason: `Structured domain guide reviewing essential formulations of ${mod.title}.`,
      })

      // 3. Hands-on Practice Activity
      const practiceTitle = `Interactive Lab: Mastering ${mod.title}`
      let practiceCompletion = `Complete hands-on exercise implementing ${mod.title}. Test edge cases and optimize performance.`
      if (domainInfo.activityTone === 'SECURITY') {
        practiceCompletion = `Execute hands-on security assessment drills in isolated lab environment: configure tools, perform target analysis, exploit verified test vectors, and document findings for ${mod.title}.`
      } else if (domainInfo.activityTone === 'DATA') {
        practiceCompletion = `Author, test, and optimize SQL queries against relational datasets demonstrating mastery of ${mod.title}.`
      } else if (domainInfo.activityTone === 'CODING') {
        practiceCompletion = `Implement working code solutions, test edge cases, and ensure clean execution for ${mod.title}.`
      } else if (domainInfo.activityTone === 'CLINICAL') {
        practiceCompletion = `Examine anatomical structures, diagnose patient case vignettes, and document clinical correlates for ${mod.title}.`
      } else if (domainInfo.activityTone === 'CREATIVE') {
        practiceCompletion = `Execute practical visual assignment applying composition, exposure settings, and technique for ${mod.title}.`
      } else if (domainInfo.activityTone === 'BUSINESS') {
        practiceCompletion = `Build targeted campaign assets, persona funnel models, or conversion calculations for ${mod.title}.`
      }

      items.push({
        title: practiceTitle,
        type: LearningItemType.EXERCISE,
        estMinutes: Math.max(20, Math.round(modMinutes * 0.35)),
        skillSlug: primarySkillSlug,
        isRequired: true,
        primaryResourceId: null,
        completionCriteria: practiceCompletion,
        reason: `Practical problem-solving to verify application skills for ${mod.title}.`,
      })

      // 4. Formative Module Mastery Check Quiz
      items.push({
        title: `Mastery Checkpoint Assessment: ${mod.title}`,
        type: LearningItemType.QUIZ,
        estMinutes: Math.max(15, Math.round(modMinutes * 0.15)),
        skillSlug: primarySkillSlug,
        isRequired: true,
        primaryResourceId: null,
        completionCriteria: `Score >=75% on diagnostic assessment validating comprehension of ${mod.title}.`,
        reason: `Formative evaluation testing comprehension of ${mod.title}.`,
      })

      // 5. Targeted Gap Remediation or Project Milestone
      if (hasWeakSkills) {
        items.push({
          title: `Targeted Gap Remediation: ${mod.title}`,
          type: LearningItemType.REVISION,
          estMinutes: Math.max(15, Math.round(modMinutes * 0.15)),
          skillSlug: primarySkillSlug,
          isRequired: true,
          primaryResourceId: null,
          completionCriteria: `Work through targeted remediation examples to resolve prerequisite weakness in ${mod.title}.`,
          reason: `Specialized reinforcement drills addressing diagnostic weaknesses in ${mod.title}.`,
        })
      } else if (mod.priority === 'HIGH' || mIdx >= finalPlan.modules.length - 2) {
        items.push({
          title: `Applied Project Milestone: ${mod.title}`,
          type: LearningItemType.PROJECT,
          estMinutes: Math.max(25, Math.round(modMinutes * 0.2)),
          skillSlug: primarySkillSlug,
          isRequired: false,
          primaryResourceId: null,
          completionCriteria: `Build a working component or practical milestone demonstrating mastery of ${mod.title}.`,
          reason: `Capstone-oriented synthesis applying ${mod.title} to realistic problem scenarios.`,
        })
      }

      const phasePrefix = mod.phase
        ? mod.phase.includes(':')
          ? mod.phase.split(':')[0]
          : mod.phase
        : null
      const formattedTitle =
        phasePrefix && !mod.title.toLowerCase().startsWith('phase')
          ? `${phasePrefix} • Module ${String(mIdx + 1)} — ${mod.title}`
          : mod.title

      modulesData.push({
        title: formattedTitle,
        description: mod.description,
        reason: mod.reason,
        estimatedHours: mod.estimatedHours,
        weekStart: mod.weekStart,
        weekEnd: mod.weekEnd,
        priority: mod.priority,
        orderIndex: mIdx + 1,
        items,
      })
    }

    const totalHours = finalPlan.totalHours
      ? finalPlan.totalHours
      : Number(
          (
            modulesData.reduce(
              (acc, m) => acc + m.items.reduce((sum, it) => sum + it.estMinutes, 0),
              0,
            ) / 60
          ).toFixed(1),
        )

    return { modulesData, totalHours }
  }

  /**
   * Schedules asynchronous background refinement of a fallback roadmap using the real AI model.
   * Runs retries over a maximum 15-minute window (900,000 ms) until the AI call succeeds,
   * then safely replaces the fallback modules while preserving learner progress.
   */
  public scheduleRoadmapRefinement(
    roadmapId: string,
    user: AuthenticatedUser,
    goalId: string,
    durationWeeks: number,
    hoursPerWeek: number,
  ): void {
    const DEADLINE_MS = 15 * 60 * 1000 // 15 minutes
    const startTime = Date.now()
    const retryDelays = [4000, 15000, 30000, 60000, 120000, 180000, 240000]

    // Non-blocking asynchronous task
    void (async () => {
      this.logger.log(
        `[RoadmapRefinement] Initiated 15-minute background AI refinement for fallback roadmap ${roadmapId}`,
      )

      let attempt = 0
      while (Date.now() - startTime < DEADLINE_MS) {
        attempt++
        const elapsedSec = Math.round((Date.now() - startTime) / 1000)

        try {
          this.logger.log(
            `[RoadmapRefinement] Attempt ${String(attempt)} (${String(elapsedSec)}s elapsed) calling real AI model for roadmap ${roadmapId}...`,
          )

          const goal = await this.prisma.goal.findUnique({ where: { id: goalId } })
          if (!goal?.generatedGraph || goal.userId !== user.id) {
            this.logger.warn(`[RoadmapRefinement] Goal ${goalId} no longer found, aborting.`)
            return
          }

          const currentRoadmap = await this.prisma.roadmap.findUnique({ where: { id: roadmapId } })
          if (!currentRoadmap || currentRoadmap.userId !== user.id) {
            this.logger.log(`[RoadmapRefinement] Roadmap ${roadmapId} was deleted, aborting.`)
            return
          }

          const prereqs = parsePrerequisites(currentRoadmap.prerequisites)
          if (prereqs.isFallback === false) {
            this.logger.log(`[RoadmapRefinement] Roadmap ${roadmapId} already upgraded.`)
            return
          }

          const graphResult = parseGraphResult(goal.generatedGraph)

          const skills = graphResult.skills
          const relationships = graphResult.relationships
          const skillSlugs = skills.map((s) => s.slug)

          const selfReported =
            typeof goal.knownSkills === 'string'
              ? goal.knownSkills
              : JSON.stringify(goal.knownSkills ?? '')
          const learnerModel = await this.learnerModelService.buildLearnerModel(
            user.id,
            skillSlugs,
            selfReported,
          )
          const gapAnalysis = this.skillGapAnalyzer.analyzeGaps(
            skills,
            relationships,
            learnerModel,
            durationWeeks,
            hoursPerWeek,
          )

          // 1. Directly invoke REAL AI model
          const aiPlan = await this.plannerAgent.planWithRealAiModel(user, {
            goal: goal.title,
            targetOutcome: goal.targetOutcome ?? goal.currentLevel,
            durationWeeks,
            hoursPerWeek,
            motivation: goal.motivation ?? 'Career',
            gapAnalysis,
            learnerModel,
          })

          // 2. Validate & repair
          const validation = this.roadmapValidator.validateAndRepair(
            aiPlan,
            gapAnalysis,
            goal.title,
          )
          const finalPlan = validation.repairedRoadmap
          const domainInfo = this.domainAnalyzer.analyzeGoal(goal.title)

          // 3. Build rich modules
          const { modulesData, totalHours } = await this.buildModulesData(
            finalPlan,
            skills,
            gapAnalysis,
            goal.title,
            domainInfo,
          )

          // 4. Atomically replace modules in database while preserving user progress
          await this.replaceRoadmapModules(
            roadmapId,
            user.id,
            finalPlan.title || goal.title,
            totalHours,
            finalPlan.skippedTopics,
            modulesData,
          )

          this.logger.log(
            `[RoadmapRefinement] SUCCESS: Roadmap ${roadmapId} replaced with real AI model curriculum (${String(modulesData.length)} modules) after ${String(elapsedSec)}s.`,
          )
          return
        } catch (err) {
          const timeLeftSec = Math.round((DEADLINE_MS - (Date.now() - startTime)) / 1000)
          this.logger.warn(
            `[RoadmapRefinement] Attempt ${String(attempt)} failed: ${err instanceof Error ? err.message : String(err)} (${String(timeLeftSec)}s remaining in 15-min window)`,
          )

          if (Date.now() - startTime >= DEADLINE_MS) break

          const delay = retryDelays[Math.min(attempt - 1, retryDelays.length - 1)] ?? 30000
          await new Promise((resolve) => setTimeout(resolve, delay))
        }
      }

      this.logger.warn(
        `[RoadmapRefinement] 15-minute refinement window expired for roadmap ${roadmapId}. Baseline fallback curriculum remains active.`,
      )
    })()
  }

  /**
   * Atomically replaces a roadmap's fallback modules with AI synthesized modules
   * while preserving any learning progress records completed by the user.
   */
  public async replaceRoadmapModules(
    roadmapId: string,
    userId: string,
    newTitle: string,
    totalHours: number,
    skippedTopics: PlannerOutput['skippedTopics'],
    modulesData: RoadmapModuleData[],
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // 1. Capture existing progress records to preserve user learning state
      const existingProgress = await tx.progressRecord.findMany({
        where: { roadmapId, userId },
        include: { learningItem: true },
      })
      const completedSlugs = new Set(
        existingProgress
          .filter((p) => p.status === 'COMPLETED' || p.progressPct >= 90 || p.progressPercent >= 90)
          .map((p) => p.learningItem.skillSlug)
          .filter(Boolean),
      )
      const completedTitles = new Set(
        existingProgress
          .filter((p) => p.status === 'COMPLETED' || p.progressPct >= 90 || p.progressPercent >= 90)
          .map((p) => p.learningItem.title.toLowerCase().trim())
          .filter(Boolean),
      )

      // 2. Delete old fallback modules (cascade deletes learning items)
      await tx.roadmapModule.deleteMany({
        where: { roadmapId },
      })

      // 3. Insert new AI-generated modules & learning items
      let previousModuleCompleted = true
      for (let mIdx = 0; mIdx < modulesData.length; mIdx++) {
        const m = modulesData[mIdx]
        if (!m) continue
        const itemsWithCompletion = m.items.map((item, itemIdx) => {
          const wasCompleted =
            (item.skillSlug !== null && completedSlugs.has(item.skillSlug)) ||
            completedTitles.has(item.title.toLowerCase().trim())
          return {
            title: item.title,
            type: item.type,
            estMinutes: item.estMinutes,
            estimatedMinutes: item.estMinutes,
            skillSlug: item.skillSlug ?? 'general',
            isRequired: item.isRequired,
            isCompleted: wasCompleted,
            orderIndex: itemIdx + 1,
            primaryResourceId: item.primaryResourceId,
            completionCriteria: item.completionCriteria ?? null,
            reason: item.reason ?? null,
          }
        })

        const allReqCompleted =
          itemsWithCompletion.length > 0 &&
          itemsWithCompletion.filter((i) => i.isRequired).every((i) => i.isCompleted)

        const isUnlocked = mIdx === 0 || previousModuleCompleted
        previousModuleCompleted = allReqCompleted

        await tx.roadmapModule.create({
          data: {
            roadmapId,
            title: m.title,
            description: m.description,
            reason: m.reason ?? null,
            estimatedHours: m.estimatedHours ?? 0,
            weekStart: m.weekStart ?? 1,
            weekEnd: m.weekEnd ?? 1,
            priority: m.priority ?? 'MEDIUM',
            orderIndex: m.orderIndex,
            isUnlocked,
            isCompleted: allReqCompleted,
            items: {
              create: itemsWithCompletion,
            },
          },
        })
      }

      // 4. Restore progress records for any matching completed items
      if (completedSlugs.size > 0 || completedTitles.size > 0) {
        const newItems = await tx.learningItem.findMany({
          where: { module: { roadmapId } },
        })
        for (const item of newItems) {
          if (
            (item.skillSlug && completedSlugs.has(item.skillSlug)) ||
            completedTitles.has(item.title.toLowerCase().trim())
          ) {
            await tx.progressRecord.create({
              data: {
                userId,
                roadmapId,
                learningItemId: item.id,
                status: 'COMPLETED',
                progressPct: 100,
                progressPercent: 100,
                completedAt: new Date(),
              },
            })
          }
        }
      }

      // 5. Update roadmap root metadata to mark refinement complete
      await tx.roadmap.update({
        where: { id: roadmapId },
        data: {
          title: newTitle,
          totalHours,
          skippedTopics: JSON.stringify(skippedTopics),
          prerequisites: JSON.stringify({
            isFallback: false,
            upgradedAt: new Date().toISOString(),
          }),
        },
      })
    })
  }

  /**
   * Manually triggers or inspects live refinement for a given roadmap.
   */
  async triggerManualRefine(user: AuthenticatedUser, roadmapId: string) {
    const roadmap = await this.prisma.roadmap.findUnique({
      where: { id: roadmapId },
      include: { goal: true },
    })
    if (roadmap === null || roadmap.userId !== user.id) throw new NotFoundError('roadmap')

    const prereqs = parsePrerequisites(roadmap.prerequisites, true)

    if (!prereqs.isFallback) {
      return {
        status: 'ALREADY_AI_GENERATED',
        message: 'Roadmap is already powered by live AI model.',
      }
    }

    this.scheduleRoadmapRefinement(
      roadmapId,
      user,
      roadmap.goalId,
      roadmap.durationWeeks ?? 12,
      roadmap.goal.hoursPerWeek,
    )

    return {
      status: 'REFINEMENT_IN_PROGRESS',
      message: 'AI refinement cycle running (completes within 15 mins).',
    }
  }
}
