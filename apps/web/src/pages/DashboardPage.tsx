/**
 * Lumora dashboard shell — the first real page of the product.
 *
 * Data is mocked: the backend arrives in Slice 3, the curriculum
 * engine in Slice 5, the tutor in Slice 8. Every visual element is a
 * Slice 1 component sitting on a Part 12 elevation surface.
 */

import {
  Avatar,
  Badge,
  Button,
  Command,
  ELEVATION,
  Icon,
  Input,
  Progress,
  ProgressRing,
  SkillChip,
  StreakFlame,
  useTheme,
  useToast,
  XpBar,
  type CommandItem,
} from '@lumora/ui'
import {
  BookOpen,
  Brain,
  CheckCircle2,
  Clock,
  Database,
  Flame,
  Layers,
  Lock,
  Map,
  Moon,
  Play,
  Search,
  Send,
  Sparkles,
  Sun,
  Target,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'

const NAV_LINKS = ['Dashboard', 'Roadmaps', 'AI Tutor', 'Workspace', 'Analytics'] as const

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

interface StatInfo {
  icon: LucideIcon
  label: string
  value: string
  hint: string
}

const STATS: StatInfo[] = [
  { icon: Clock, label: 'Study time', value: '14.5 h', hint: 'this week' },
  { icon: Target, label: 'Quiz accuracy', value: '94%', hint: 'last 30 days' },
  { icon: BookOpen, label: 'Cards due', value: '5', hint: 'review today' },
  { icon: Flame, label: 'Streak', value: '12 d', hint: 'personal best 21' },
]

const TUTOR_CHIPS = [
  { icon: Zap, text: 'Take quick quiz' },
  { icon: BookOpen, text: 'Review flashcards' },
  { icon: Sparkles, text: 'Explain a concept' },
] as const

function Navbar({ onOpenPalette }: { onOpenPalette: () => void }) {
  const { resolved, setMode } = useTheme()
  return (
    <nav className={`dash-nav ${ELEVATION.floating.className}`} aria-label="Main">
      <a className="dash-nav__brand" href="/" aria-label="Lumora home">
        <img className="dash-nav__logo" src="/lumora-logo.png" alt="Lumora" />
      </a>
      <ul className="dash-nav__links">
        {NAV_LINKS.map((link) => (
          <li key={link}>
            <a
              className={link === 'Dashboard' ? 'dash-nav__link is-active' : 'dash-nav__link'}
              href="#"
              {...(link === 'Dashboard' ? { 'aria-current': 'page' as const } : {})}
            >
              {link}
            </a>
          </li>
        ))}
      </ul>
      <div className="dash-nav__actions">
        <Button
          variant="ghost"
          size="sm"
          iconStart={<Icon icon={Search} />}
          onClick={onOpenPalette}
        >
          ⌘K
        </Button>
        <StreakFlame days={12} />
        <Button
          variant="ghost"
          size="sm"
          aria-label={resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          iconStart={<Icon icon={resolved === 'dark' ? Sun : Moon} />}
          onClick={() => {
            setMode(resolved === 'dark' ? 'light' : 'dark')
          }}
        />
        <Avatar name="Learner One" size="md" />
      </div>
    </nav>
  )
}

function Hero() {
  return (
    <header className={`dash-hero ${ELEVATION.raised.className}`}>
      <div>
        <p className="dash-hero__eyebrow text-body-sm">Good evening — pick up where you left off</p>
        <h1 className="dash-hero__title text-h1">Full-Stack AI Engineer</h1>
        <div className="dash-hero__meta">
          <Badge variant="brand" pill>
            Active roadmap
          </Badge>
          <span>17 of 25 skills mastered</span>
          <span aria-hidden>·</span>
          <span>~12 min left in current lesson</span>
        </div>
        <div className="dash-hero__xp">
          <XpBar level={5} xp={320} xpMax={500} />
        </div>
        <Button size="lg" iconStart={<Icon icon={Play} />}>
          Resume learning
        </Button>
      </div>
      <div className="dash-hero__ring">
        <ProgressRing value={68} size={104} strokeWidth={7} label="Roadmap progress" />
        <span className="dash-hero__ring-value" aria-hidden>
          68%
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

interface TutorMessage {
  from: 'ai' | 'user'
  text: string
}

function TutorWidget() {
  const [messages, setMessages] = useState<TutorMessage[]>([
    {
      from: 'ai',
      text: 'Welcome back! Yesterday you struggled with HNSW index tuning — want to revisit it with a 3-question warm-up before the next lesson?',
    },
  ])
  const [draft, setDraft] = useState('')

  const send = (text: string) => {
    const trimmed = text.trim()
    if (trimmed === '') return
    setMessages((prev) => [
      ...prev,
      { from: 'user', text: trimmed },
      {
        from: 'ai',
        text: 'The real tutor arrives in Slice 8 — for now I can only agree that this is an excellent question.',
      },
    ])
    setDraft('')
  }

  return (
    <section className={`dash-tutor ${ELEVATION.raised.className}`} aria-label="AI tutor">
      <div className="dash-tutor__head">
        <span className="dash-tutor__status" aria-hidden />
        <h2 className="dash-tutor__title text-h4">AI Tutor</h2>
        <Badge variant="ai" pill>
          <Icon icon={Sparkles} size="sm" /> online
        </Badge>
      </div>
      <div className="dash-tutor__feed" aria-live="polite">
        {messages.map((message, i) => (
          <p
            key={i}
            className={
              message.from === 'user'
                ? 'dash-tutor__bubble dash-tutor__bubble--user'
                : 'dash-tutor__bubble'
            }
          >
            {message.text}
          </p>
        ))}
      </div>
      <div className="dash-tutor__chips">
        {TUTOR_CHIPS.map((chip) => (
          <Button
            key={chip.text}
            variant="secondary"
            size="sm"
            iconStart={<Icon icon={chip.icon} />}
            onClick={() => {
              send(chip.text)
            }}
          >
            {chip.text}
          </Button>
        ))}
      </div>
      <form
        className="dash-tutor__composer"
        onSubmit={(event) => {
          event.preventDefault()
          send(draft)
        }}
      >
        <Input
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value)
          }}
          placeholder="Ask anything about your current module…"
          aria-label="Message the AI tutor"
          prefix={<Icon icon={Sparkles} />}
        />
        <Button type="submit" iconStart={<Icon icon={Send} />} aria-label="Send message" />
      </form>
    </section>
  )
}

function Stats() {
  return (
    <div className="dash-stats">
      {STATS.map((stat) => (
        // glass-1: the surface surfaces.css names for stat tiles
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

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useToast()
  const { resolved, setMode } = useTheme()

  // Real actions where they exist; honest toasts where the feature
  // lands in a later slice.
  const later = (what: string, slice: number) => () => {
    toast({
      title: `${what} arrives with Slice ${String(slice)}`,
      description: 'The palette is real — that destination is still being built.',
    })
  }

  const items: CommandItem[] = [
    {
      id: 'resume',
      label: 'Resume learning',
      icon: Play,
      group: 'Learn',
      onSelect: later('The lesson player', 5),
    },
    {
      id: 'quiz',
      label: 'Take a quick quiz',
      icon: Zap,
      group: 'Learn',
      onSelect: later('Quizzes', 8),
    },
    {
      id: 'cards',
      label: 'Review flashcards',
      icon: BookOpen,
      group: 'Learn',
      onSelect: later('Spaced repetition', 8),
    },
    {
      id: 'roadmaps',
      label: 'Go to roadmaps',
      icon: Map,
      group: 'Navigate',
      keywords: ['learn', 'curriculum'],
      onSelect: later('Routing', 2),
    },
    {
      id: 'tutor',
      label: 'Ask the AI tutor',
      icon: Sparkles,
      group: 'Navigate',
      keywords: ['chat', 'help'],
      onSelect: later('The real tutor', 8),
    },
    {
      id: 'theme',
      label: resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
      icon: resolved === 'dark' ? Sun : Moon,
      group: 'Preferences',
      keywords: ['dark', 'light', 'appearance'],
      onSelect: () => {
        setMode(resolved === 'dark' ? 'light' : 'dark')
      },
    },
  ]

  return <Command open={open} onClose={onClose} items={items} />
}

export function DashboardPage() {
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  return (
    <div className="dash">
      <Navbar
        onOpenPalette={() => {
          setPaletteOpen(true)
        }}
      />
      <CommandPalette
        open={paletteOpen}
        onClose={() => {
          setPaletteOpen(false)
        }}
      />
      <Hero />
      <section aria-label="Active curriculum">
        <div className="dash-section__head">
          <h2 className="dash-section__title text-h3">Active curriculum</h2>
          <Button variant="link" size="sm">
            View full roadmap
          </Button>
        </div>
        <div className="dash-modules">
          {MODULES.map((module) => (
            <ModuleCard key={module.title} module={module} />
          ))}
        </div>
      </section>
      <div className="dash-bottom">
        <TutorWidget />
        <section aria-label="Learning analytics">
          <div className="dash-section__head">
            <h2 className="dash-section__title text-h3">This week</h2>
          </div>
          <Stats />
        </section>
      </div>
    </div>
  )
}
