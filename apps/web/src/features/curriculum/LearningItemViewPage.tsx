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

const DEFAULT_SEGMENTS: TranscriptSegment[] = [
  {
    id: 'seg-1',
    start: 0,
    end: 38,
    topic: 'Introduction & Protocol Evolution',
    text: 'Welcome to this deep dive into modern web protocols. To understand HTTP/2 and HTTP/3, we must first understand how HTTP/1.1 handled request-response lifecycles over standard TCP connections.',
  },
  {
    id: 'seg-2',
    start: 38,
    end: 80,
    topic: 'HTTP/1.1 Head-of-Line Blocking',
    text: 'In HTTP/1.1, pipelining attempted to send multiple requests without waiting for replies, but responses still had to arrive in exact FIFO order. A single slow request stalled all subsequent assets, known as head-of-line blocking.',
  },
  {
    id: 'seg-3',
    start: 80,
    end: 155,
    topic: 'HTTP/2 Binary Framing Layer',
    text: 'HTTP/2 revolutionizes transport by breaking messages into small, structured binary frames instead of plain text. Frames belong to streams, and each frame has a type like HEADERS, DATA, or SETTINGS.',
  },
  {
    id: 'seg-4',
    start: 155,
    end: 235,
    topic: 'Multiplexing over Single TCP',
    text: 'Because frames have stream IDs, the browser can interleave dozens of requests and responses concurrently over one TCP connection. This eliminates domain sharding hacks like using multiple CDN subdomains.',
  },
  {
    id: 'seg-5',
    start: 235,
    end: 320,
    topic: 'HPACK Header Compression',
    text: 'Repeated headers like cookies and user-agent strings consumed huge bandwidth. HTTP/2 uses HPACK: static and dynamic tables that allow subsequent requests to send only 1-2 byte index pointers rather than repetitive ASCII strings.',
  },
  {
    id: 'seg-6',
    start: 320,
    end: 410,
    topic: 'Transport-Level TCP Bottleneck',
    text: 'Even with HTTP/2 multiplexing, if a single TCP packet drops on a flaky mobile network, the entire TCP window halts waiting for retransmission. This is transport-layer head-of-line blocking.',
  },
  {
    id: 'seg-7',
    start: 410,
    end: 540,
    topic: 'HTTP/3 over QUIC & UDP',
    text: 'HTTP/3 replaces TCP with QUIC on top of UDP. Each stream is truly independent at the transport layer: a dropped packet on stream 3 never pauses stream 5, enabling zero-RTT connection resumption.',
  },
  {
    id: 'seg-8',
    start: 540,
    end: 642,
    topic: 'Architectural Summary & Key Takeaways',
    text: 'In summary, HTTP/2 gives binary multiplexing and header compression over TCP. HTTP/3 builds on QUIC over UDP to defeat packet-loss stalls. Choose HTTP/2 for server-to-server microservices and HTTP/3 for edge client networks.',
  },
]

const CHAPTERS: ChapterItem[] = [
  { time: 0, label: '00:00 Introduction', duration: '0:38' },
  { time: 38, label: '00:38 HTTP/1.1 Model', duration: '0:42' },
  { time: 80, label: '01:20 Binary Framing', duration: '1:15' },
  { time: 155, label: '02:35 Multiplexing', duration: '1:20' },
  { time: 410, label: '06:50 HTTP/3 & QUIC', duration: '2:10' },
]

const LESSON_QUIZ: QuizQuestion[] = [
  {
    id: 'q1',
    question: 'What primary problem in HTTP/1.1 does HTTP/2 multiplexing resolve?',
    options: [
      'TLS certificate negotiation handshake delay',
      'Application-layer head-of-line blocking across concurrent requests',
      'Excessive DNS query resolution times',
      'CPU overhead during gzip body decompression',
    ],
    correctIndex: 1,
    explanation:
      'In HTTP/1.1, responses had to return in the exact order requested. HTTP/2 interleaves independent binary frames across streams, so slow requests no longer delay other responses.',
  },
  {
    id: 'q2',
    question: 'Which compression mechanism does HTTP/2 use to optimize redundant request headers?',
    options: ['Gzip Deflate', 'Brotli Stream', 'HPACK Table Compression', 'Snappy Header Framing'],
    correctIndex: 2,
    explanation:
      'HPACK uses static and dynamic index tables to encode recurring headers (like User-Agent or Cookie) into tiny numeric offsets.',
  },
  {
    id: 'q3',
    question: 'Why does HTTP/3 migrate from TCP to QUIC running over UDP?',
    options: [
      'To prevent transport-layer packet loss on one stream from stalling all other streams',
      'Because UDP provides built-in browser hardware encryption',
      'UDP headers allow larger cookie storage limits',
      'TCP does not support IPv6 routing protocols',
    ],
    correctIndex: 0,
    explanation:
      'Under TCP, any dropped packet stops the entire connection window. QUIC handles loss per-stream over UDP, keeping all other multiplexed streams flowing uninterrupted.',
  },
]

const SKILLS_DATA: LessonSkillItem[] = [
  {
    id: 's-http',
    name: 'Web Protocols (HTTP/1.1)',
    status: 'PROFICIENT',
    mastery: 78,
    levelLabel: 'Proficient (Level 3)',
  },
  {
    id: 's-multiplex',
    name: 'HTTP/2 Stream Multiplexing',
    status: 'LEARNING',
    mastery: 52,
    levelLabel: 'Developing (Level 2)',
  },
  {
    id: 's-quic',
    name: 'QUIC Transport & UDP Framing',
    status: 'LOCKED',
    mastery: 0,
    levelLabel: 'Prerequisite Locked',
  },
]

export function LearningItemViewPage() {
  const { roadmapId = 'demo-roadmap-1', itemId = 'item-1' } = useParams<{
    roadmapId: string
    itemId: string
  }>()
  const playerRef = useRef<LumoraPlayerRef | null>(null)

  // Player state
  const [currentVideoUrl, setCurrentVideoUrl] = useState(
    'https://www.youtube.com/watch?v=UMwQjFzTQXw',
  )
  const [currentVideoTitle, setCurrentVideoTitle] = useState(
    'HTTP/1.1 vs HTTP/2 vs HTTP/3 - Web Protocols & Multiplexing Explained',
  )
  const [channelTitle, setChannelTitle] = useState('ByteByteGo')
  const [seekSeconds, setSeekSeconds] = useState<number | undefined>(undefined)
  const [activeChapterIndex, setActiveChapterIndex] = useState(0)

  // Lesson status state
  const [isCompleted, setIsCompleted] = useState(false)
  const [isBookmarked, setIsBookmarked] = useState(false)

  // Notes state
  const storageKey = `lumora_notes_${roadmapId}_${itemId}`
  const [notesText, setNotesText] = useState(() => {
    return (
      localStorage.getItem(storageKey) ??
      `### Key Architectural Takeaways\n- **HTTP/1.1 Head-of-line blocking**: Pipelining failed because FIFO response ordering held up subsequent assets.\n- **HTTP/2 Binary Framing**: Stream IDs allow interleaving multiple requests/responses over a single TCP socket.\n- **HPACK**: Dynamic table indexing drastically shrinks mobile cookie/header overhead.\n- **HTTP/3 over QUIC**: Defeats TCP packet-loss stalls using UDP transport.`
    )
  })
  const [notesSavedAlert, setNotesSavedAlert] = useState(false)

  // Quiz state
  const [userAnswers, setUserAnswers] = useState<Record<string, number>>({})
  const [quizSubmitted, setQuizSubmitted] = useState(false)

  // AI Tutor chat state
  const [tutorMode, setTutorMode] = useState<TutorMode>('EXPLAIN')
  const [tutorMessages, setTutorMessages] = useState<TutorMessageItem[]>([
    {
      id: 'welcome-tutor',
      sender: 'TUTOR',
      content:
        '👋 Welcome! I am your Lumora AI Tutor for **Web Protocols & Binary Framing**.\n\nAsk me anything about binary framing, stream multiplexing, or how to inspect HTTP/2 frames in Chrome DevTools. You can also click any citation to jump directly to that timestamp in the video!',
      mode: 'EXPLAIN',
      createdAt: new Date().toISOString(),
    },
  ])
  const [tutorInput, setTutorInput] = useState('')
  const [tutorLoading, setTutorLoading] = useState(false)
  const tutorEndRef = useRef<HTMLDivElement | null>(null)

  // YouTube Alternatives search modal state
  const [showSearchModal, setShowSearchModal] = useState(false)
  const [searchQuery, setSearchQuery] = useState('HTTP/2 web protocols networking')
  const [searchResults, setSearchResults] = useState<YouTubeSearchResultItem[]>([])
  const [isSearching, setIsSearching] = useState(false)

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
    localStorage.setItem(storageKey, notesText)
    setNotesSavedAlert(true)
    const timer = setTimeout(() => {
      setNotesSavedAlert(false)
    }, 2000)
    return () => {
      clearTimeout(timer)
    }
  }, [notesText, storageKey])

  // Initial YouTube search load for modal
  useEffect(() => {
    void handleSearchVideos('HTTP/2 web protocols deep dive')
  }, [])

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
    if (res.platform === 'YouTube') {
      setCurrentVideoUrl(res.url)
      setCurrentVideoTitle(res.title)
      setChannelTitle(res.author)
      handleSeek(0, 0)
    }
  }

  const handleSendTutorMessage = async (queryToSend?: string) => {
    const q = queryToSend ?? tutorInput
    if (!q.trim() || tutorLoading) return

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
          ? 'Imagine HTTP/1.1 was a single-lane road where cars (requests) had to travel one after another. If a huge truck broke down in front, everyone was stuck! HTTP/2 built a massive multi-lane highway (multiplexing) where cars zip side-by-side in independent lanes.'
          : tutorMode === 'SOCRATIC'
            ? 'What happens when a single TCP packet is dropped midway on an HTTP/2 connection carrying 50 different requests? Does the browser process the other 49, or does TCP hold them all up?'
            : `**HTTP/2 Multiplexing** breaks requests and responses into independent binary frames tagged with a stream ID. Multiple streams travel concurrently over a single TCP socket connection.\n\nKey advantages:\n- Eliminates head-of-line blocking at the application layer\n- Drastically lowers round-trip latency\n- Saves server socket and buffer memory compared to creating 6 parallel connections per domain.`

      const botMsg: TutorMessageItem = {
        id: `tutor-${String(Date.now())}`,
        sender: 'TUTOR',
        content: fallbackReply,
        mode: tutorMode,
        citations: [
          {
            markerIndex: 1,
            chunkId: 'chunk-stream-multiplex',
            quote: 'Multiplexing interleaves independent binary frames over one TCP connection.',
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

  return (
    <div className="w-full max-w-[1460px] mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-8 animate-fadeIn">
      {/* 1. LESSON HEADER */}
      <LessonHeader
        roadmapId={roadmapId}
        roadmapTitle="Backend Engineering"
        moduleTitle="Web Protocols & Networking"
        lessonTitle={currentVideoTitle}
        durationText="10m 42s"
        instructor={channelTitle}
        lessonNumber={4}
        totalLessons={12}
        isCompleted={isCompleted}
        isBookmarked={isBookmarked}
        onToggleComplete={() => {
          setIsCompleted(!isCompleted)
        }}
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
        chapters={CHAPTERS}
        activeChapterIndex={activeChapterIndex}
        onSeek={handleSeek}
      />

      {/* 3. LESSON WORKSPACE (70% Main Content / 30% AI Tutor Panel) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2">
        {/* Left Column (70% - 8 cols on lg) */}
        <div className="lg:col-span-8 space-y-8">
          <LessonContent
            summaryText="Learn how HTTP evolved from HTTP/1.1 to HTTP/2 and HTTP/3. Understand how binary framing, stream multiplexing, HPACK table compression, and QUIC over UDP defeat head-of-line blocking and maximize modern network throughput."
            learningObjectives={[
              'HTTP/1.1 request/response pipelining model and head-of-line blocking bottlenecks',
              'HTTP/2 binary framing layer: frames, streams, and bidirectional multiplexing over 1 TCP connection',
              'HPACK header table compression to reduce redundant mobile bandwidth consumption',
              'Transport-layer TCP packet-loss stalls vs HTTP/3 zero-RTT connection resumption on QUIC/UDP',
            ]}
            skillTags={['Backend Engineering', 'Web Protocols', 'HTTP/2', 'Networking', 'QUIC']}
            segments={DEFAULT_SEGMENTS}
            activeSegmentIndex={activeChapterIndex}
            quizQuestions={LESSON_QUIZ}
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
          <LessonSkillSection skills={SKILLS_DATA} roadmapId={roadmapId} />

          {/* 5. ALTERNATIVE WAYS TO LEARN */}
          <LessonAlternativeResources
            onSelectResource={handleSelectAlternativeResource}
            onOpenSearchModal={() => {
              setShowSearchModal(true)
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
            currentSkillName="Web Protocols & HTTP/2"
            currentChapterTitle={CHAPTERS[activeChapterIndex]?.label ?? 'HTTP/2 Binary Framing'}
            skillMastery={72}
            onSendMessage={handleSendTutorMessage}
            onSeekToTimestamp={(sec) => {
              handleSeek(sec)
            }}
          />
        </div>
      </div>

      {/* 6. BOTTOM NAVIGATION BAR */}
      <LessonNavigation
        roadmapId={roadmapId}
        previousLesson={{
          id: 'item-1',
          title: 'HTTP/1.1 Model & Head-of-Line Blocking',
        }}
        nextLesson={{
          id: 'item-2',
          title: 'HTTP Caching, CDNs & ETag Validation',
        }}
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
