import { Button, EmptyState } from '@lumora/ui'
import { BookOpen, Compass, FileText, MessageCircle, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'

/** Placeholder for the marketing pages that get real content in a later slice. */
export function SimplePage({ title }: { title: string }) {
  return (
    <main className="simple-page">
      <h1 className="text-h2">{title}</h1>
      <p>This page is part of Lumora’s website foundation.</p>
    </main>
  )
}

import type { LucideIcon } from 'lucide-react'

const shellPages: Record<string, { title: string; description: string; icon: LucideIcon }> = {
  '/learn': {
    title: 'Your learning paths',
    description: 'Your personalised roadmaps will appear here.',
    icon: Compass,
  },
  '/tutor': {
    title: 'AI Tutor',
    description: 'Your context-aware tutor will appear here.',
    icon: MessageCircle,
  },
  '/workspace': {
    title: 'Workspace',
    description: 'Notes, highlights, and study materials will appear here.',
    icon: FileText,
  },
  '/analytics': {
    title: 'Progress',
    description: 'Your evidence-led progress will appear here.',
    icon: Sparkles,
  },
} as const

/** A route that exists and explains itself — never a broken page (Step 2.2). */
export function ShellPage({ path }: { path: keyof typeof shellPages }) {
  const page = shellPages[path]
  if (page === undefined) {
    return <SimplePage title="Page not found" />
  }
  return (
    <EmptyState
      icon={page.icon}
      title={page.title}
      description={page.description}
      action={<Button disabled>Coming soon</Button>}
    />
  )
}

export function RoadmapDetailPage() {
  return (
    <EmptyState
      icon={BookOpen}
      title="Roadmap detail"
      description="The curriculum engine will populate this route in Slice 5."
    />
  )
}

export function NotFoundPage() {
  return (
    <EmptyState
      title="Page not found"
      description="The page you requested does not exist."
      action={
        <Link className="btn btn--primary btn--md" to="/">
          Go home
        </Link>
      }
    />
  )
}
