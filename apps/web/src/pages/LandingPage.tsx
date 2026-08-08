import { Accordion, AccordionItem, Badge, Card, CardBody, Icon } from '@lumora/ui'
import {
  BarChart3,
  BookOpen,
  Brain,
  Briefcase,
  CheckCircle2,
  Compass,
  GraduationCap,
  MessageCircleQuestion,
  Quote,
  RefreshCw,
  Repeat,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { useAuth } from '../features/auth/AuthProvider'

/** The 8-step core loop from `planner.md` Part 1.4. */
const CORE_LOOP = [
  { icon: Target, title: 'Set a goal', body: 'Tell Lumora what you want to be able to do.' },
  {
    icon: Compass,
    title: 'Get a roadmap',
    body: 'A human-verified curriculum, ordered by prerequisites.',
  },
  {
    icon: Search,
    title: 'Find real resources',
    body: 'The best existing material, rated and deduplicated.',
  },
  { icon: BookOpen, title: 'Study', body: 'Video, docs, and practice in one workspace.' },
  {
    icon: Sparkles,
    title: 'Ask the tutor',
    body: 'Answers grounded in what you are studying, with citations.',
  },
  {
    icon: CheckCircle2,
    title: 'Practise',
    body: 'Exercises that check understanding, not recall.',
  },
  {
    icon: Repeat,
    title: 'Review',
    body: 'Spaced repetition schedules what you are about to forget.',
  },
  {
    icon: BarChart3,
    title: 'See mastery',
    body: 'Evidence per skill — not a percentage of videos watched.',
  },
]

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Verified curriculum',
    body: 'Every path is checked by a human before a learner sees it. No hallucinated syllabus.',
  },
  {
    icon: Brain,
    title: 'Citation-grounded tutor',
    body: 'The tutor answers from your material and shows its sources, so you can check it.',
  },
  {
    icon: Repeat,
    title: 'Spaced repetition',
    body: 'Reviews are scheduled at the moment forgetting starts, not on a fixed timetable.',
  },
  {
    icon: BarChart3,
    title: 'Mastery tracking',
    body: 'Progress is measured per skill, from what you can do, not what you clicked.',
  },
  {
    icon: RefreshCw,
    title: 'Adapts as you go',
    body: 'Struggle with a topic and the path changes. Race ahead and it changes too.',
  },
  {
    icon: Rocket,
    title: 'Built for finishing',
    body: 'The whole product is designed around the part everyone quits: week three.',
  },
]

const PERSONAS = [
  {
    icon: GraduationCap,
    title: 'The career switcher',
    body: 'Needs a credible path from where they are to employable, without a degree.',
  },
  {
    icon: Briefcase,
    title: 'The working professional',
    body: 'Has five hours a week and cannot waste one of them on the wrong resource.',
  },
  {
    icon: BookOpen,
    title: 'The student',
    body: 'Wants to actually understand the material, not survive the exam.',
  },
  {
    icon: Compass,
    title: 'The self-directed learner',
    body: 'Has the motivation and the bookmarks, and no structure to hold them together.',
  },
]

const FAQS = [
  {
    q: 'Is Lumora just ChatGPT with extra steps?',
    a: 'No. A general chatbot will happily invent a syllabus and cite nothing. Lumora builds from a curriculum that a human has verified, and the tutor answers from your actual material with citations you can open.',
  },
  {
    q: 'Do I need to pay to start?',
    a: 'No. You can set a goal, get a roadmap, and start learning for free. Paid plans add depth, not access.',
  },
  {
    q: 'Where do the learning resources come from?',
    a: 'Existing material on the open web — the best of it. Lumora finds, rates, and deduplicates it, so you are not choosing between forty tutorials of unknown quality.',
  },
  {
    q: 'What if I fall behind?',
    a: 'Your plan adapts. Lumora reschedules around the time you actually have, and the review system prioritises what you are closest to forgetting.',
  },
  {
    q: 'Can I use it for something niche?',
    a: 'Yes. If a verified path does not exist yet, Lumora builds one and routes it through verification before you start.',
  },
]

export function LandingPage() {
  const { user } = useAuth()
  const primaryHref = user === null ? '/signup' : '/dashboard'
  const primaryLabel = user === null ? 'Start learning free' : 'Go to your dashboard'

  return (
    <main className="landing">
      <section className="landing-hero">
        <Badge variant="brand">An AI Learning Operating System</Badge>
        <h1 className="landing-hero__title">Learn it properly. Finish it this time.</h1>
        <p className="landing-hero__lede">
          Lumora turns a goal into a verified path, real resources, and a tutor that cites its
          sources — then keeps you moving until you have actually mastered it.
        </p>
        <div className="landing-hero__actions">
          <Link className="btn btn--primary btn--lg" to={primaryHref}>
            {primaryLabel}
          </Link>
          <a className="btn btn--secondary btn--lg" href="#how-it-works">
            See how it works
          </a>
        </div>
        <p className="landing-hero__note">Free to start · No card required</p>

        <div
          className="landing-hero__shot"
          role="img"
          aria-label="A preview of the Lumora dashboard"
        >
          <div className="landing-shot">
            <div className="landing-shot__bar">
              <span />
              <span />
              <span />
            </div>
            <div className="landing-shot__body">
              <div className="landing-shot__side">
                {['Dashboard', 'Learn', 'Tutor', 'Workspace', 'Analytics'].map((label) => (
                  <span key={label} className="landing-shot__nav">
                    {label}
                  </span>
                ))}
              </div>
              <div className="landing-shot__main">
                <div className="landing-shot__hero">
                  <strong>Backend Engineering</strong>
                  <span>68% mastery · 12-day streak</span>
                </div>
                <div className="landing-shot__cards">
                  <div className="landing-shot__card">
                    <span>PostgreSQL</span>
                    <em>Mastered</em>
                  </div>
                  <div className="landing-shot__card">
                    <span>HTTP &amp; APIs</span>
                    <em>In progress</em>
                  </div>
                  <div className="landing-shot__card">
                    <span>Auth &amp; Security</span>
                    <em>Next up</em>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section landing-problem">
        <h2 className="text-h2">Most self-teaching fails the same way</h2>
        <div className="landing-problem__grid">
          <Card>
            <CardBody>
              <h3>You cannot tell what is good</h3>
              <p>
                Forty tutorials, no way to know which one is accurate or current until you have
                wasted an evening on it.
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h3>No order, so no traction</h3>
              <p>
                You learn things out of sequence, hit a wall built from a gap three topics back, and
                conclude you are not smart enough.
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h3>Progress is invisible</h3>
              <p>
                Watching is not learning. Without evidence of what you can actually do, motivation
                quietly runs out around week three.
              </p>
            </CardBody>
          </Card>
        </div>
      </section>

      <section className="landing-section" id="how-it-works">
        <h2 className="text-h2">How it works</h2>
        <p className="landing-section__lede">Eight steps, on a loop, until the goal is met.</p>
        <ol className="landing-loop">
          <span className="landing-loop__track" aria-hidden="true" />
          <span className="landing-loop__orb" aria-hidden="true" />
          {CORE_LOOP.map((stage, index) => (
            <li key={stage.title} className="landing-loop__step">
              <span className="landing-loop__index" aria-hidden>
                {index + 1}
              </span>
              <Icon icon={stage.icon} />
              <h3>{stage.title}</h3>
              <p>{stage.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-section" id="features">
        <h2 className="text-h2">What makes it different</h2>
        <div className="landing-features">
          {FEATURES.map((feature) => (
            <Card key={feature.title} hoverLift>
              <CardBody>
                <Icon icon={feature.icon} />
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </CardBody>
            </Card>
          ))}
        </div>
      </section>

      <section className="landing-section">
        <h2 className="text-h2">Who it's for</h2>
        <div className="landing-personas">
          {PERSONAS.map((persona) => (
            <div key={persona.title} className="landing-persona">
              <Icon icon={persona.icon} />
              <h3>{persona.title}</h3>
              <p>{persona.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-section landing-proof">
        <Icon icon={Quote} size="lg" />
        <p className="landing-proof__quote">
          Lumora is in active development. Real learner stories will live here once the first cohort
          has finished their paths — placeholders would not be worth your trust.
        </p>
        <Link to="/signup">Be one of the first →</Link>
      </section>

      <section className="landing-section" id="faq">
        <h2 className="text-h2">
          <Icon icon={MessageCircleQuestion} /> Questions
        </h2>
        <Accordion>
          {FAQS.map((faq) => (
            <AccordionItem key={faq.q} value={faq.q} title={faq.q}>
              <p>{faq.a}</p>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      <section className="landing-cta">
        <h2 className="text-h2">Pick something you have been putting off.</h2>
        <p>Set the goal. Lumora handles the path.</p>
        <Link className="btn btn--primary btn--lg" to={primaryHref}>
          {primaryLabel}
        </Link>
      </section>
    </main>
  )
}
