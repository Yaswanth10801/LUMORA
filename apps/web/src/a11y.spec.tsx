import { render } from '@testing-library/react'
import axe from 'axe-core'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { LumoraPlayer } from './components/LumoraPlayer'
import { QuizModal } from './components/tutor/QuizModal'
import { RetentionVelocityCard } from './features/analytics/RetentionVelocityCard'
import { StudyHeatmap } from './features/analytics/StudyHeatmap'
import {
  LessonAITutorPanel,
  LessonAlternativeResources,
  LessonContent,
  LessonHeader,
  LessonNavigation,
  LessonSkillSection,
  LessonVideoSection,
} from './features/curriculum/lesson'

// Helper to run axe-core on a rendered React container
async function runAxe(container: HTMLElement) {
  const results = await axe.run(container, {
    iframes: false,
    rules: {
      'color-contrast': { enabled: false },
    },
  })
  return results.violations
}

describe('Automated Component Accessibility Audits (axe-core)', () => {
  it('audits LumoraPlayer component', async () => {
    const { container } = render(
      <LumoraPlayer title="Lesson Video" videoUrl="https://www.youtube.com/watch?v=UMwQjFzTQXw" />,
    )
    const violations = await runAxe(container)
    if (violations.length > 0) {
      console.log(
        'LumoraPlayer violations:',
        violations.map((v) => ({ id: v.id, desc: v.description })),
      )
    }
    expect(violations).toEqual([])
  })

  it('audits LessonNavigation component', async () => {
    const { container } = render(
      <MemoryRouter>
        <LessonNavigation
          previousLesson={{ id: 'item-1', title: 'Intro to HTTP' }}
          nextLesson={{ id: 'item-3', title: 'Binary Framing' }}
        />
      </MemoryRouter>,
    )
    const violations = await runAxe(container)
    if (violations.length > 0) {
      console.log(
        'LessonNavigation violations:',
        violations.map((v) => ({ id: v.id, desc: v.description })),
      )
    }
    expect(violations).toEqual([])
  })

  it('audits LessonHeader component', async () => {
    const { container } = render(
      <MemoryRouter>
        <LessonHeader
          lessonTitle="HTTP/2 Multiplexing"
          isCompleted={false}
          isBookmarked={false}
          onToggleComplete={vi.fn()}
          onToggleBookmark={vi.fn()}
        />
      </MemoryRouter>,
    )
    const violations = await runAxe(container)
    if (violations.length > 0) {
      console.log(
        'LessonHeader violations:',
        violations.map((v) => ({ id: v.id, desc: v.description })),
      )
    }
    expect(violations).toEqual([])
  })

  it('audits LessonVideoSection component', async () => {
    const { container } = render(
      <LessonVideoSection
        playerRef={{ current: null }}
        videoTitle="Multiplexing Deep Dive"
        videoUrl="https://www.youtube.com/watch?v=UMwQjFzTQXw"
        chapters={[
          { time: 0, label: '00:00 Introduction', duration: '2:00' },
          { time: 120, label: '02:00 Binary Framing', duration: '5:00' },
        ]}
        onSeek={vi.fn()}
      />,
    )
    const violations = await runAxe(container)
    if (violations.length > 0) {
      console.log(
        'LessonVideoSection violations:',
        violations.map((v) => ({ id: v.id, desc: v.description })),
      )
    }
    expect(violations).toEqual([])
  })

  it('audits LessonSkillSection component', async () => {
    const { container } = render(
      <MemoryRouter>
        <LessonSkillSection />
      </MemoryRouter>,
    )
    const violations = await runAxe(container)
    if (violations.length > 0) {
      console.log(
        'LessonSkillSection violations:',
        violations.map((v) => ({ id: v.id, desc: v.description })),
      )
    }
    expect(violations).toEqual([])
  })

  it('audits LessonAlternativeResources component', async () => {
    const { container } = render(
      <LessonAlternativeResources
        resources={[
          {
            id: 'alt-1',
            title: 'HTTP/2 Guide',
            platform: 'YouTube',
            duration: '10 min',
            author: 'Engineering Pro',
            url: 'https://youtube.com',
            badge: 'Direct Match',
            coverage: 95,
            description: 'Alternative guide to HTTP/2.',
          },
        ]}
      />,
    )
    const violations = await runAxe(container)
    if (violations.length > 0) {
      console.log(
        'LessonAlternativeResources violations:',
        violations.map((v) => ({ id: v.id, desc: v.description })),
      )
    }
    expect(violations).toEqual([])
  })

  it('audits RetentionVelocityCard component', async () => {
    const { container } = render(
      <RetentionVelocityCard
        velocity={{
          skillsPerWeek: 4,
          targetSkillsPerWeek: 5,
          trend: 'on_track',
          weeksActive: 2,
          totalSkillsMastered: 8,
        }}
        dropOffRisk={{
          riskLevel: 'LOW',
          riskScore: 12,
          factors: [],
          recommendedAction: 'Keep current pace.',
        }}
        optimalStudyTime={{
          optimalTimeWindow: 'Morning (8am - 10am)',
          peakPerformanceHour: 9,
          averageSessionMinutes: 45,
          insights: 'Best focus window.',
        }}
        projectedFinishDate="2026-12-01"
        estimatedWeeks={8}
        projectionBasis="Based on current completion pace"
      />,
    )
    const violations = await runAxe(container)
    if (violations.length > 0) {
      console.log(
        'RetentionVelocityCard violations:',
        violations.map((v) => ({ id: v.id, desc: v.description })),
      )
    }
    expect(violations).toEqual([])
  })

  it('audits QuizModal component', async () => {
    const { container } = render(<QuizModal resourceId="item-1" onClose={vi.fn()} />)
    const violations = await runAxe(container)
    if (violations.length > 0) {
      console.log(
        'QuizModal violations:',
        violations.map((v) => ({ id: v.id, desc: v.description })),
      )
    }
    expect(violations).toEqual([])
  })

  it('audits LessonAITutorPanel component', async () => {
    const { container } = render(
      <LessonAITutorPanel
        tutorMode="EXPLAIN"
        setTutorMode={vi.fn()}
        tutorMessages={[
          {
            id: '1',
            sender: 'USER',
            content: 'What is HTTP/2?',
            mode: 'EXPLAIN',
            createdAt: new Date().toISOString(),
          },
          {
            id: '2',
            sender: 'TUTOR',
            content: 'HTTP/2 introduces binary framing.',
            mode: 'EXPLAIN',
            createdAt: new Date().toISOString(),
          },
        ]}
        tutorInput=""
        setTutorInput={vi.fn()}
        tutorLoading={false}
        tutorEndRef={{ current: null }}
        onSendMessage={vi.fn(() => Promise.resolve())}
        onSeekToTimestamp={vi.fn()}
      />,
    )
    const violations = await runAxe(container)
    if (violations.length > 0) {
      console.log(
        'LessonAITutorPanel violations:',
        violations.map((v) => ({ id: v.id, desc: v.description })),
      )
    }
    expect(violations).toEqual([])
  })

  it('audits LessonContent component', async () => {
    const { container } = render(
      <LessonContent
        summaryText="Lesson summary"
        learningObjectives={['Understand HTTP/2']}
        skillTags={['Protocols']}
        segments={[]}
        activeSegmentIndex={0}
        quizQuestions={[
          {
            id: 'q1',
            question: 'What is binary framing?',
            options: ['Protocol level unit', 'Text based syntax'],
            correctIndex: 0,
            explanation: 'Binary frames replace text lines.',
          },
        ]}
        userAnswers={{}}
        quizSubmitted={false}
        notesText="My notes"
        notesSavedAlert={false}
        onSeek={vi.fn()}
        onSelectQuizOption={vi.fn()}
        onSubmitQuiz={vi.fn()}
        onResetQuiz={vi.fn()}
        onChangeNotes={vi.fn()}
      />,
    )
    const violations = await runAxe(container)
    if (violations.length > 0) {
      console.log(
        'LessonContent violations:',
        violations.map((v) => ({ id: v.id, desc: v.description })),
      )
    }
    expect(violations).toEqual([])
  })

  it('audits StudyHeatmap component', async () => {
    const { container } = render(
      <StudyHeatmap
        days={[
          {
            date: '2026-10-01',
            minutes: 45,
            count: 2,
            intensity: 2,
            lessonsCompleted: 1,
            quizzesAttempted: 1,
            flashcardsReviewed: 10,
            xpEarned: 80,
          },
          {
            date: '2026-10-02',
            minutes: 0,
            count: 0,
            intensity: 0,
            lessonsCompleted: 0,
            quizzesAttempted: 0,
            flashcardsReviewed: 0,
            xpEarned: 0,
          },
        ]}
        currentStreak={5}
        longestStreak={14}
        totalHours={18.5}
      />,
    )
    const violations = await runAxe(container)
    if (violations.length > 0) {
      console.log(
        'StudyHeatmap violations:',
        violations.map((v) => ({ id: v.id, desc: v.description })),
      )
    }
    expect(violations).toEqual([])
  })
})
