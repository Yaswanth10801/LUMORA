import { Button, Card } from '@lumora/ui'
import { Play, Search, Video, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'

import type { LumoraPlayerRef } from '../../components/LumoraPlayer'
import {
  tutorApiService,
  type TutorMessageItem,
  type TutorMode,
} from '../../services/tutor.service'
import { youtubeApiService, type YouTubeSearchResultItem } from '../../services/youtube.service'
import { roadmapService } from '../../services/roadmap.service'
import type { ApiRoadmap, ApiRoadmapItem, ApiRoadmapModule } from './roadmap/roadmapAdapter'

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
  type LessonSkillItem,
  type QuizQuestion,
  type TranscriptSegment,
} from './lesson'

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

function generateDynamicChapters(title: string, totalSec: number): ChapterItem[] {
  const safeSec = Math.max(120, totalSec)
  const part = Math.floor(safeSec / 5)
  return [
    { time: 0, label: `00:00 Intro: ${title}`, duration: formatDuration(part) },
    { time: part, label: `${formatTime(part)} Core Architecture`, duration: formatDuration(part) },
    { time: part * 2, label: `${formatTime(part * 2)} Step-by-Step Implementation`, duration: formatDuration(part) },
    { time: part * 3, label: `${formatTime(part * 3)} Best Practices & Edge Cases`, duration: formatDuration(part) },
    { time: part * 4, label: `${formatTime(part * 4)} Summary & Next Steps`, duration: formatDuration(safeSec - part * 4) },
  ]
}

function generateDynamicSegments(title: string, domain: string, totalSec: number): TranscriptSegment[] {
  const safeSec = Math.max(120, totalSec)
  const part = Math.floor(safeSec / 5)
  return [
    {
      id: 'seg-1',
      start: 0,
      end: part,
      topic: `Overview & Context of ${title}`,
      text: `Welcome to this comprehensive tutorial on ${title}. In this session, we establish the foundational mental models, design requirements, and key architectural concepts required for ${domain}.`,
    },
    {
      id: 'seg-2',
      start: part,
      end: part * 2,
      topic: 'Core Mechanics & Mental Models',
      text: `Let's break down the underlying mechanics. When working with ${title}, understanding data flow, internal abstractions, and execution lifecycle prevents common operational bugs.`,
    },
    {
      id: 'seg-3',
      start: part * 2,
      end: part * 3,
      topic: 'Hands-on Implementation',
      text: `Here we construct a practical example step-by-step. Notice how idiomatic patterns for ${title} ensure clean separation of concerns and maintainability across modern applications.`,
    },
    {
      id: 'seg-4',
      start: part * 3,
      end: part * 4,
      topic: 'Fault Tolerance & Diagnostics',
      text: `In production environments, edge cases and failure modes must be accounted for. We examine error recovery, latency considerations, and testing methodologies for ${title}.`,
    },
    {
      id: 'seg-5',
      start: part * 4,
      end: safeSec,
      topic: 'Summary & Production Readiness',
      text: `To wrap up, review the key takeaways and architectural decisions covered today. Be sure to check your understanding in the quiz tab and test the concepts in your own workspace.`,
    },
  ]
}

function generateDynamicQuiz(title: string): QuizQuestion[] {
  return [
    {
      id: 'q1',
      question: `What is the primary architectural purpose of ${title}?`,
      options: [
        `Provides foundational abstractions, predictability, and clean design patterns for ${title}`,
        'Legacy backwards compatibility only with minimal real-world performance benefit',
        'Automatic cloud deployment without configuring infrastructure or credentials',
        'Direct low-level memory allocation bypassing language runtimes',
      ],
      correctIndex: 0,
      explanation: `Mastering ${title} establishes robust mental models and idiomatic structure necessary for reliable production systems.`,
    },
    {
      id: 'q2',
      question: `Which methodology is considered an industry best practice when working with ${title}?`,
      options: [
        'Hardcoding configurations directly into application business logic',
        'Adopting modular structure, comprehensive error handling, and structured testing',
        'Bypassing type checking and validation for faster compilation',
        'Disabling monitoring and metrics collection to reduce overhead',
      ],
      correctIndex: 1,
      explanation: `Production readiness for ${title} requires modular separation, proactive validation, and structured error resilience.`,
    },
    {
      id: 'q3',
      question: `How should performance profiling and debugging be conducted for ${title}?`,
      options: [
        'Only after customer outages occur in production',
        'Relying solely on visual inspection without benchmarking or logs',
        'Using systematic profiling, structured observability, and continuous verification drills',
        'Performance optimization is unnecessary for modern computing stacks',
      ],
      correctIndex: 2,
      explanation: `Systematic profiling and automated test assertions ensure systems built with ${title} scale reliably under load.`,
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
      title: item.primaryResource.title || item.title,
      channel: item.primaryResource.channelName || 'YouTube',
      durationSec:
        item.primaryResource.durationSeconds || (item.estMinutes ? item.estMinutes * 60 : 640),
    }
  }

  // 2. Any video item in the same module
  const modVideo = mod?.items?.find(
    (i) =>
      i.primaryResource?.url &&
      (i.primaryResource.url.includes('youtube') || i.primaryResource.url.includes('youtu.be')),
  )
  if (modVideo?.primaryResource?.url) {
    return {
      url: modVideo.primaryResource.url,
      title: modVideo.primaryResource.title || modVideo.title,
      channel: modVideo.primaryResource.channelName || 'YouTube',
      durationSec:
        modVideo.primaryResource.durationSeconds ||
        (modVideo.estMinutes ? modVideo.estMinutes * 60 : 640),
    }
  }

  // 3. Any video anywhere in the roadmap
  for (const m of rm.modules || []) {
    const v = m.items?.find(
      (i) =>
        i.primaryResource?.url &&
        (i.primaryResource.url.includes('youtube') || i.primaryResource.url.includes('youtu.be')),
    )
    if (v?.primaryResource?.url) {
      return {
        url: v.primaryResource.url,
        title: v.primaryResource.title || v.title,
        channel: v.primaryResource.channelName || 'YouTube',
        durationSec:
          v.primaryResource.durationSeconds || (v.estMinutes ? v.estMinutes * 60 : 640),
      }
    }
  }

  // 4. Clean fallback for the specific topic
  return {
    url: 'https://www.youtube.com/watch?v=Lu8lXXlstvM',
    title: `${mod?.title || item?.title || rm.title} Tutorial & Overview`,
    channel: 'Lumora Curriculum',
    durationSec: 600,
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
      const flatItems = (rm.modules || []).flatMap((m) => m.items || [])
      setAllItems(flatItems)

      let item = flatItems.find((i) => i.id === itemId)
      if (!item && flatItems.length > 0) {
        item = flatItems[0]
      }
      setCurrentItem(item ?? null)

      const mod =
        (rm.modules || []).find((m) => (m.items || []).some((i) => i.id === item?.id)) ||
        rm.modules?.[0] ||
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

      // Generate chapters and transcript
      const chapList = generateDynamicChapters(mod?.title || item?.title || rm.title, resolved.durationSec)
      setChapters(chapList)
      setSegments(generateDynamicSegments(mod?.title || item?.title || rm.title, rm.domain || 'Technology', resolved.durationSec))

      // Quiz questions
      setQuizQuestions(generateDynamicQuiz(mod?.title || item?.title || 'this module'))
      setUserAnswers({})
      setQuizSubmitted(false)

      // Initialize notes
      const savedNotes = localStorage.getItem(`lumora_notes_${roadmapId}_${itemId}`)
      if (savedNotes) {
        setNotesText(savedNotes)
      } else if (item?.primaryResource?.description && item.primaryResource.description.length > 30) {
        setNotesText(item.primaryResource.description)
      } else {
        const modArticle = mod?.items?.find(
          (i) => i.type === 'ARTICLE' && i.primaryResource?.description && i.primaryResource.description.length > 30,
        )
        if (modArticle?.primaryResource?.description) {
          setNotesText(modArticle.primaryResource.description)
        } else {
          const topic = mod?.title || item?.title || rm.title
          setNotesText(
            `### ${topic} — Review & Architecture Notes\n\n- **Foundational Concepts**: Core principles, execution lifecycle, and mental models for ${topic}.\n- **Implementation Patterns**: Recommended directory layout, idiomatic syntax, and design conventions.\n- **Resilience & Testing**: Edge case diagnostics, boundary checking, and automated test coverage.\n- **Action Lab**: Execute the hands-on project drills to solidify understanding.`,
          )
        }
      }

      // Initialize AI Tutor greeting
      const currentTopicName = mod?.title || item?.title || rm.title
      setTutorMessages([
        {
          id: `welcome-${Date.now()}`,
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

  const handleSendTutorMessage = async (queryToSend?: string) => {
    const q = queryToSend ?? tutorInput
    if (!q.trim() || tutorLoading) return

    const topic = currentModule?.title || currentItem?.title || roadmap?.title || 'this lesson'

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
  const nextItem = currentItemIndex < allItems.length - 1 ? allItems[currentItemIndex + 1] : undefined

  const previousLesson = prevItem
    ? {
        id: prevItem.id || `item-${currentItemIndex}`,
        title: prevItem.title,
      }
    : null

  const nextLesson = nextItem
    ? {
        id: nextItem.id || `item-${currentItemIndex + 2}`,
        title: nextItem.title,
      }
    : null

  // Derived skills list for skill section
  const skillsForSection: LessonSkillItem[] = (roadmap.modules || []).slice(0, 6).map((m, idx) => ({
    id: m.id || `mod-${idx}`,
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
  const alternativeResources: AlternativeResourceItem[] = (currentModule?.items || [])
    .filter((i) => i.id !== currentItem?.id && i.primaryResource)
    .map((i, idx) => ({
      id: i.id || `alt-${idx}`,
      title: i.primaryResource?.title || i.title,
      platform: i.type === 'VIDEO' ? 'YouTube' : 'Article',
      duration: i.duration || `${i.estMinutes || 15} min`,
      author: i.primaryResource?.channelName || 'Lumora Curriculum',
      url: i.primaryResource?.url || 'https://www.youtube.com',
      badge: i.type === 'VIDEO' ? 'Video Lesson' : 'Review Notes',
      coverage: Math.max(75, 94 - idx * 4),
      description:
        i.primaryResource?.description?.slice(0, 140) ||
        `Complementary lesson material for ${i.title}.`,
    }))

  return (
    <div className="w-full max-w-[1460px] mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-8 animate-fadeIn">
      {/* 1. LESSON HEADER */}
      <LessonHeader
        roadmapId={roadmap.id}
        roadmapTitle={roadmap.title}
        moduleTitle={currentModule?.title || 'Curriculum Module'}
        lessonTitle={currentItem?.title || currentVideoTitle}
        durationText={currentItem?.duration || `${currentItem?.estMinutes || 15}m`}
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2">
        {/* Left Column (70% - 8 cols on lg) */}
        <div className="lg:col-span-8 space-y-8">
          <LessonContent
            summaryText={
              currentModule?.description ||
              `Master ${currentItem?.title || currentModule?.title} through step-by-step video instruction, architectural notes, and practical quizzes.`
            }
            learningObjectives={[
              `Understand core mental models and foundational principles for ${currentModule?.title || currentItem?.title}`,
              `Analyze real-world architecture patterns, idiomatic practices, and system conventions`,
              `Diagnose common operational bottlenecks, error states, and debugging methodologies`,
              `Apply hands-on knowledge to design and implement reliable production solutions`,
            ]}
            skillTags={[
              roadmap.domain || 'Technology',
              currentModule?.title || 'Core Module',
              currentItem?.skillSlug || currentItem?.title || 'Lesson',
            ].filter(Boolean) as string[]}
            segments={segments}
            activeSegmentIndex={activeChapterIndex}
            quizQuestions={quizQuestions}
            userAnswers={userAnswers}
            quizSubmitted={quizSubmitted}
            notesText={notesText}
            notesSavedAlert={notesSavedAlert}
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
                      title: `${currentModule?.title || currentItem?.title} Architectural Deep Dive`,
                      platform: 'YouTube',
                      duration: '15 min',
                      author: channelTitle,
                      url: currentVideoUrl,
                      badge: 'Direct Match',
                      coverage: 95,
                      description: `Recommended alternative lesson for ${currentModule?.title || currentItem?.title}.`,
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

        {/* Right Column (30% - 4 cols on lg) */}
        <div className="lg:col-span-4 sticky top-6">
          <LessonAITutorPanel
            tutorMode={tutorMode}
            setTutorMode={setTutorMode}
            tutorMessages={tutorMessages}
            tutorInput={tutorInput}
            setTutorInput={setTutorInput}
            tutorLoading={tutorLoading}
            tutorEndRef={tutorEndRef}
            currentSkillName={currentModule?.title || currentItem?.title || roadmap.title}
            currentChapterTitle={chapters[activeChapterIndex]?.label ?? currentItem?.title ?? 'Overview'}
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
                <Video className="w-4 h-4 text-brand" />
                <h3 className="text-sm font-bold text-primary">Alternative Learning Videos</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowSearchModal(false)
                }}
                className="p-1 rounded-lg text-secondary hover:text-primary transition-colors"
              >
                <X className="w-4 h-4" />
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
                <Search className="w-4 h-4 absolute left-3 text-secondary" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                  }}
                  placeholder="Search alternate YouTube lectures..."
                  className="w-full border rounded-xl pl-9 pr-24 py-2 text-xs focus:outline-none"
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
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {isSearching ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-secondary text-xs">
                  <div className="w-5 h-5 border-2 border-brand border-t-transparent rounded-full animate-spin" />
                  <span>Searching YouTube index...</span>
                </div>
              ) : searchResults.length > 0 ? (
                searchResults.map((vid) => (
                  <div
                    key={vid.id}
                    onClick={() => {
                      handleSwitchVideo(vid)
                    }}
                    className="p-3 rounded-2xl border transition-all hover:scale-[1.01] cursor-pointer flex gap-3.5 items-center group"
                    style={{
                      backgroundColor: 'rgb(var(--bg-sunken))',
                      borderColor: 'rgb(var(--border-subtle))',
                    }}
                  >
                    {/* Thumbnail */}
                    <div className="w-28 h-18 rounded-xl overflow-hidden shrink-0 relative bg-black">
                      <img
                        src={vid.thumbnailUrl}
                        alt={vid.title}
                        className="w-full h-full object-cover group-hover:opacity-80 transition-opacity"
                      />
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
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
                  </div>
                ))
              ) : (
                <div className="py-12 text-center text-xs text-secondary">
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
