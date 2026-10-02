/**
 * Lumora dashboard shell — the first real page of the product.
 *
 * Data is mocked: the backend arrives in Slice 3, the curriculum
 * engine in Slice 5, the tutor in Slice 8. Every visual element is a
 * Slice 1 component sitting on a Part 12 elevation surface.
 *
 * Slice 1 built this as a standalone page, so it carried its own navbar
 * and ⌘K palette. Since Slice 2 it renders inside `AppLayout`, which owns
 * the chrome — the copies here were removed rather than duplicated.
 */

import {
  Badge,
  Button,
  ELEVATION,
  Icon,
  Progress,
  ProgressRing,
  SkillChip,
  XpBar,
} from '@lumora/ui'
import {
  ArrowRight,
  BookOpen,
  Bot,
  Brain,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  Database,
  Flame,
  Globe,
  Layers,
  Lock,
  Play,
  Server,
  Sparkles,
  Star,
  Target,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  analyticsService,
  type DashboardData,
  type HeatmapDay,
  type RetentionPoint,
} from '../services/analytics.service'
import {
  StudyHeatmap,
  WeakTopicsCard,
  RetentionVelocityCard,
  WeeklyReportCard,
} from '../features/analytics'

interface ModuleInfo {
  icon: LucideIcon
  title: string
  desc: string
  progress: number
  state: 'mastered' | 'active' | 'locked'
  skills: { label: string; level: 0 | 1 | 2 | 3 | 4 }[]
}

const MODULES: ModuleInfo[] = [
  {
    icon: Database,
    title: 'PostgreSQL & Relational Schemas',
    desc: 'Normalisation, indexing strategy, and schema design for real workloads.',
    progress: 100,
    state: 'mastered',
    skills: [
      { label: 'SQL', level: 4 },
      { label: 'Indexing', level: 4 },
    ],
  },
  {
    icon: Layers,
    title: 'RAG Pipeline & Vector Search',
    desc: 'Chunking, embeddings, and retrieval quality with pgvector.',
    progress: 75,
    state: 'active',
    skills: [
      { label: 'Embeddings', level: 3 },
      { label: 'pgvector', level: 2 },
    ],
  },
  {
    icon: Brain,
    title: 'AI Tutor Orchestration',
    desc: 'Prompt routing, context assembly, and cost control with NestJS.',
    progress: 0,
    state: 'locked',
    skills: [
      { label: 'NestJS', level: 1 },
      { label: 'Prompting', level: 0 },
    ],
  },
]

export interface RecommendedCourse {
  id: string
  title: string
  category: 'ai' | 'backend' | 'frontend' | 'cloud'
  categoryLabel: string
  icon: LucideIcon
  level: 'Beginner' | 'Intermediate' | 'Advanced'
  duration: string
  rating: number
  learners: string
  description: string
  skills: string[]
  route: string
  featured?: boolean
}

const RECOMMENDED_COURSES: RecommendedCourse[] = [
  {
    id: 'course-ai-agentic',
    title: 'Full-Stack AI & Agentic Systems',
    category: 'ai',
    categoryLabel: 'AI & Machine Learning',
    icon: Bot,
    level: 'Advanced',
    duration: '32 hours',
    rating: 4.95,
    learners: '2.4k learners',
    description:
      'Architect multi-agent orchestration, pgvector hybrid RAG pipelines, and real-time Gemini Flash reasoning engines.',
    skills: ['pgvector', 'Agent Workflows', 'Gemini Flash', 'RAG Retrieval', 'NestJS'],
    route: '/learn/demo-roadmap-1',
    featured: true,
  },
  {
    id: 'course-distributed-systems',
    title: 'High-Throughput Distributed Systems',
    category: 'backend',
    categoryLabel: 'Backend & Systems',
    icon: Server,
    level: 'Advanced',
    duration: '28 hours',
    rating: 4.92,
    learners: '1.8k learners',
    description:
      'Master event-driven microservices with Kafka, gRPC protocols, distributed consensus, and Redis cluster caching.',
    skills: ['Kafka', 'gRPC', 'PostgreSQL', 'Redis', 'Distributed Locks'],
    route: '/learn',
  },
  {
    id: 'course-llm-fine-tuning',
    title: 'LLM Fine-Tuning & Evaluation',
    category: 'ai',
    categoryLabel: 'AI & Machine Learning',
    icon: Cpu,
    level: 'Advanced',
    duration: '36 hours',
    rating: 4.98,
    learners: '1.5k learners',
    description:
      'Explore transformer attention architectures, parameter-efficient LoRA/QLoRA fine-tuning, and automated guardrail evaluation.',
    skills: ['Transformers', 'PyTorch', 'LoRA', 'vLLM', 'Model Eval'],
    route: '/learn',
  },
  {
    id: 'course-react-design-systems',
    title: 'React 19 & High-Performance UI',
    category: 'frontend',
    categoryLabel: 'Frontend & UI',
    icon: Code2,
    level: 'Intermediate',
    duration: '24 hours',
    rating: 4.89,
    learners: '3.1k learners',
    description:
      'Build ultra-smooth interactive web applications with React 19 Server Components, canvas visualizations, and custom design tokens.',
    skills: ['React 19', 'TypeScript', 'Tailwind 4', 'Design Systems', 'Micro-interactions'],
    route: '/learn',
  },
  {
    id: 'course-cloud-kubernetes',
    title: 'Cloud-Native Platform & Kubernetes',
    category: 'cloud',
    categoryLabel: 'Cloud & DevOps',
    icon: Globe,
    level: 'Intermediate',
    duration: '30 hours',
    rating: 4.91,
    learners: '1.2k learners',
    description:
      'Deploy resilient auto-scaling infrastructure with Kubernetes, Helm charts, Terraform IaC, and OpenTelemetry observability.',
    skills: ['Kubernetes', 'Docker', 'Terraform', 'OpenTelemetry', 'CI/CD Pipelines'],
    route: '/learn',
  },
  {
    id: 'course-database-internals',
    title: 'Database Internals & Storage Engines',
    category: 'backend',
    categoryLabel: 'Backend & Systems',
    icon: Database,
    level: 'Advanced',
    duration: '26 hours',
    rating: 4.94,
    learners: '1.4k learners',
    description:
      'Understand B-Tree indexing, Write-Ahead Logs (WAL), MVCC concurrency control, and query optimizer execution plans.',
    skills: ['B-Trees', 'WAL Internals', 'MVCC', 'Query Planning', 'LSM Trees'],
    route: '/learn',
  },
]

const CATEGORY_FILTERS = [
  { id: 'all', label: 'All Recommendations' },
  { id: 'ai', label: '🤖 AI & Machine Learning' },
  { id: 'backend', label: '⚡ Systems & Backend' },
  { id: 'frontend', label: '🎨 Frontend & UI' },
  { id: 'cloud', label: '☁️ Cloud & DevOps' },
] as const

function Hero({ data }: { data?: DashboardData | null }) {
  const completion = data ? data.progress.roadmapCompletion : 68
  const masteredCount = data ? data.progress.skillsMastered : 17
  const totalSkills = data ? data.progress.totalSkills : 25

  return (
    <header className={`dash-hero ${ELEVATION.raised.className}`}>
      <div>
        <p className="dash-hero__eyebrow text-body-sm">Welcome back — pick up where you left off</p>
        <h1 className="dash-hero__title text-h1">Full-Stack AI Engineer</h1>
        <div className="dash-hero__meta">
          <Badge variant="brand" pill>
            Active roadmap
          </Badge>
          <span>
            {masteredCount} of {totalSkills} skills mastered
          </span>
          <span aria-hidden>·</span>
          <span>
            {data?.progress.projectedFinishDate
              ? `Est. finish ${new Date(data.progress.projectedFinishDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
              : '~12 min left in current lesson'}
          </span>
        </div>
        <div className="dash-hero__xp">
          <XpBar level={5} xp={320} xpMax={500} />
        </div>
        <Link to="/learn/demo-roadmap-1">
          <Button size="lg" iconStart={<Icon icon={Play} />}>
            Resume learning
          </Button>
        </Link>
      </div>
      <div className="dash-hero__ring">
        <ProgressRing value={completion} size={104} strokeWidth={7} label="Roadmap progress" />
        <span className="dash-hero__ring-value" aria-hidden>
          {completion}%
        </span>
        <span className="dash-hero__ring-caption">roadmap complete</span>
      </div>
    </header>
  )
}

function ModuleCard({ module }: { module: ModuleInfo }) {
  const locked = module.state === 'locked'
  return (
    <article className={`dash-module ${ELEVATION.raised.className}${locked ? ' is-locked' : ''}`}>
      <div className="dash-module__top">
        <span className="dash-module__icon">
          <Icon icon={module.icon} size="lg" />
        </span>
        {module.state === 'mastered' && (
          <Badge variant="success" pill>
            <Icon icon={CheckCircle2} size="sm" /> Mastered
          </Badge>
        )}
        {module.state === 'active' && (
          <Badge variant="brand" pill>
            <Icon icon={Zap} size="sm" /> In progress
          </Badge>
        )}
        {locked && (
          <Badge variant="neutral" pill>
            <Icon icon={Lock} size="sm" /> Up next
          </Badge>
        )}
      </div>
      <h3 className="dash-module__title text-h4">{module.title}</h3>
      <p className="dash-module__desc">{module.desc}</p>
      <div className="dash-module__skills">
        {module.skills.map((skill) => (
          <SkillChip key={skill.label} label={skill.label} level={skill.level} />
        ))}
      </div>
      <div className="dash-module__foot">
        <Progress
          value={module.progress}
          success={module.state === 'mastered'}
          label={`${module.title} progress`}
        />
        <span>{module.progress}%</span>
      </div>
    </article>
  )
}

function RecommendedSection() {
  const [activeFilter, setActiveFilter] = useState<string>('all')

  const filteredCourses =
    activeFilter === 'all'
      ? RECOMMENDED_COURSES
      : RECOMMENDED_COURSES.filter((c) => c.category === activeFilter)

  return (
    <section aria-label="Preset Recommended Courses and Paths">
      <div className="dash-section__head">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <Badge variant="brand" pill>
              <Icon icon={Sparkles} size="sm" /> AI Recommendations
            </Badge>
          </div>
          <h2 className="dash-section__title text-h3">Recommended Learning Paths</h2>
          <p className="dash-hero__eyebrow text-body-sm" style={{ marginTop: '6px' }}>
            Curated, industry-aligned roadmaps calibrated to your career ambitions
          </p>
        </div>

        <Link to="/learn">
          <Button variant="link" size="sm" iconEnd={<Icon icon={ArrowRight} />}>
            Explore all tracks
          </Button>
        </Link>
      </div>

      {/* Filter Category Chips */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          overflowX: 'auto',
          marginBottom: '24px',
          paddingBottom: '8px',
        }}
      >
        {CATEGORY_FILTERS.map((cat) => {
          const isSelected = activeFilter === cat.id
          return (
            <Button
              key={cat.id}
              variant={isSelected ? 'primary' : 'secondary'}
              size="md"
              onClick={() => setActiveFilter(cat.id)}
            >
              {cat.label}
            </Button>
          )
        })}
      </div>

      {/* Courses Grid */}
      <div className="dash-modules">
        {filteredCourses.map((course) => {
          return (
            <article
              key={course.id}
              className={`dash-module ${ELEVATION.raised.className}`}
              style={{ position: 'relative', overflow: 'hidden' }}
            >
              {/* Highlight Glow for Featured Courses */}
              {course.featured && (
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    left: 0,
                    height: '4px',
                    backgroundColor: 'rgb(var(--bg-brand-primary))',
                  }}
                />
              )}

              <div className="dash-module__top" style={{ marginTop: '4px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span className="dash-module__icon">
                    <Icon icon={course.icon} size="lg" />
                  </span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span
                      style={{
                        color: 'rgb(var(--text-brand))',
                        fontSize: '0.6875rem',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                      }}
                    >
                      {course.categoryLabel}
                    </span>
                    <span
                      style={{
                        color: 'rgb(var(--text-tertiary))',
                        fontSize: '0.65625rem',
                        fontWeight: 500,
                      }}
                    >
                      {course.level}
                    </span>
                  </div>
                </div>

                {course.featured && (
                  <Badge variant="brand" pill>
                    ⭐ Popular
                  </Badge>
                )}
              </div>

              <h3 className="dash-module__title text-h4">{course.title}</h3>
              <p className="dash-module__desc">{course.description}</p>

              <div className="dash-module__skills">
                {course.skills.map((skill, i) => (
                  <SkillChip
                    key={skill}
                    label={skill}
                    level={Math.max(0, 4 - i) as 0 | 1 | 2 | 3 | 4}
                  />
                ))}
              </div>

              <div
                className="dash-module__foot"
                style={{
                  paddingTop: '16px',
                  marginTop: '4px',
                  borderTop: '1px solid rgb(var(--border-subtle))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1 }}>
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '0.75rem',
                      fontWeight: 500,
                      color: 'rgb(var(--text-secondary))',
                    }}
                  >
                    <Icon icon={Clock} size="sm" style={{ color: 'rgb(var(--text-brand))' }} />
                    {course.duration}
                  </span>
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '0.75rem',
                      fontWeight: 500,
                      color: 'rgb(var(--text-secondary))',
                    }}
                  >
                    <Icon icon={Star} size="sm" style={{ color: 'rgb(var(--text-warning))' }} />
                    {course.rating}
                  </span>
                </div>

                <Link to={course.route}>
                  <Button size="sm" iconEnd={<Icon icon={ArrowRight} />}>
                    Start Path
                  </Button>
                </Link>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function Stats({ data }: { data?: DashboardData | null }) {
  const statList = [
    {
      icon: Clock,
      label: 'Study time',
      value: data ? `${data.progress.totalHoursInvested} h` : '14.5 h',
      hint: data?.today.todayMinutes ? `${data.today.todayMinutes}m studied today` : 'total logged',
    },
    {
      icon: Target,
      label: 'Quiz accuracy',
      value: data && data.weeklyReport ? `${data.weeklyReport.quizAccuracy || 92}%` : '94%',
      hint: 'cognitive accuracy',
    },
    {
      icon: BookOpen,
      label: 'Cards due',
      value: data ? `${data.today.flashcardsDueCount}` : '5',
      hint: 'spaced repetition',
    },
    {
      icon: Flame,
      label: 'Streak',
      value: data ? `${data.today.currentStreak} d` : '12 d',
      hint: data ? `personal best ${data.today.longestStreak} d` : 'personal best 21',
    },
  ]

  return (
    <div className="dash-stats">
      {statList.map((stat) => (
        <div key={stat.label} className="dash-stat glass-1">
          <span className="dash-stat__label">
            <Icon icon={stat.icon} size="sm" /> {stat.label}
          </span>
          <span className="dash-stat__value">{stat.value}</span>
          <span className="dash-stat__hint">{stat.hint}</span>
        </div>
      ))}
    </div>
  )
}

export function DashboardPage() {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null)
  const [heatmapDays, setHeatmapDays] = useState<HeatmapDay[]>([])
  const [retentionPoints, setRetentionPoints] = useState<RetentionPoint[]>([])
  const [, setLoading] = useState(true)

  useEffect(() => {
    let isCancelled = false
    async function loadData() {
      try {
        const [dash, heatmap, retention] = await Promise.all([
          analyticsService.getDashboard().catch(() => null),
          analyticsService.getHeatmap(365).catch(() => []),
          analyticsService.getRetentionCurve().catch(() => []),
        ])
        if (!isCancelled) {
          if (dash) setDashboardData(dash)
          if (heatmap && heatmap.length > 0) setHeatmapDays(heatmap)
          if (retention && retention.length > 0) setRetentionPoints(retention)
        }
      } catch (err) {
        console.warn('Analytics API unavailable:', err)
      } finally {
        if (!isCancelled) setLoading(false)
      }
    }
    loadData()
    return () => {
      isCancelled = true
    }
  }, [])

  return (
    <div className="dash">
      <Hero data={dashboardData} />

      {/* Slice 10 Step 10.3: AI Weekly Report */}
      {dashboardData?.weeklyReport && <WeeklyReportCard report={dashboardData.weeklyReport} />}

      {/* Slice 10 Step 10.2: Study Heatmap Calendar */}
      <StudyHeatmap
        days={heatmapDays}
        currentStreak={dashboardData?.today.currentStreak ?? 12}
        longestStreak={dashboardData?.today.longestStreak ?? 21}
        totalHours={dashboardData?.progress.totalHoursInvested ?? 14.5}
      />

      {/* Slice 10 Step 10.2 & 10.4: Weak Topics & Retention Velocity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <WeakTopicsCard
          topics={
            dashboardData?.weakTopics && dashboardData.weakTopics.length > 0
              ? dashboardData.weakTopics
              : [
                  {
                    skillSlug: 'sql-joins-indexing',
                    skillName: 'SQL Joins & Indexing',
                    score: 45,
                    level: 'LEARNING',
                    decayDays: 16,
                    recommendation:
                      'Retention fading (16 days untouched). Practice quiz suggested.',
                  },
                  {
                    skillSlug: 'asynchronous-event-loop',
                    skillName: 'Event Loop & Microtasks',
                    score: 62,
                    level: 'FAMILIAR',
                    decayDays: 8,
                    recommendation: 'Quiz accuracy is 62%. Revisit concurrency fundamentals.',
                  },
                ]
          }
        />

        <RetentionVelocityCard
          velocity={
            dashboardData?.velocity ?? {
              skillsPerWeek: 2.1,
              targetSkillsPerWeek: 2.0,
              trend: 'on_track',
              weeksActive: 6,
              totalSkillsMastered: 17,
            }
          }
          dropOffRisk={
            dashboardData?.dropOffRisk ?? {
              riskLevel: 'LOW',
              riskScore: 18,
              factors: ['Consistent study pattern detected.'],
              recommendedAction: 'Keep up the steady momentum with today’s next scheduled lesson.',
            }
          }
          optimalStudyTime={
            dashboardData?.optimalStudyTime ?? {
              optimalTimeWindow: '7:00 PM – 9:00 PM',
              peakPerformanceHour: 19,
              averageSessionMinutes: 28,
              insights: 'Highest concentration and quiz scores occur in the evening.',
            }
          }
          projectedFinishDate={dashboardData?.progress.projectedFinishDate ?? '2026-11-15'}
          estimatedWeeks={dashboardData?.progress.estimatedWeeksRemaining ?? 6}
          projectionBasis={
            dashboardData?.progress.projectionBasis ?? 'Computed from your verified pace.'
          }
          retentionCurve={retentionPoints}
        />
      </div>

      {/* Preset Recommended Courses Section */}
      <RecommendedSection />

      {/* Active Curriculum Modules */}
      <section aria-label="Active curriculum">
        <div className="dash-section__head">
          <h2 className="dash-section__title text-h3">Active curriculum</h2>
          <Link to="/learn/demo-roadmap-1">
            <Button variant="link" size="sm">
              View full roadmap
            </Button>
          </Link>
        </div>
        <div className="dash-modules">
          {MODULES.map((module) => (
            <ModuleCard key={module.title} module={module} />
          ))}
        </div>
      </section>

      {/* Analytics & Weekly Momentum */}
      <section aria-label="Learning analytics & weekly momentum">
        <div className="dash-section__head">
          <div>
            <h2 className="dash-section__title text-h3">Weekly Momentum</h2>
            <p className="text-body-sm text-[rgb(var(--text-secondary))] m-0 mt-1">
              Your study streaks, review retention, and cognitive accuracy
            </p>
          </div>
        </div>
        <Stats data={dashboardData} />
      </section>
    </div>
  )
}
