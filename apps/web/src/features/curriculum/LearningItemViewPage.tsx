import { Button, Card } from '@lumora/ui'
import { ArrowLeft, ArrowRight, CheckCircle2, MessageCircle, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { LumoraPlayer } from '../../components/LumoraPlayer'

interface TranscriptSegment {
  start: number
  end: number
  text: string
}

export function LearningItemViewPage() {
  const { roadmapId, itemId } = useParams<{ roadmapId: string; itemId: string }>()
  const [activeTab, setActiveTab] = useState<'TRANSCRIPT' | 'NOTES' | 'TUTOR'>('TRANSCRIPT')
  const [isCompleted, setIsCompleted] = useState(false)
  const [showAlternatives, setShowAlternatives] = useState(false)

  const [segments] = useState<TranscriptSegment[]>([
    { start: 0, end: 15, text: 'Welcome to this in-depth guide on HTTP/1.1 and HTTP/2 framing.' },
    {
      start: 15,
      end: 45,
      text: 'First, let us examine the 3-way TCP handshake and TLS key negotiation.',
    },
    { start: 45, end: 90, text: 'Multiplexed streams in HTTP/2 eliminate head-of-line blocking.' },
    {
      start: 90,
      end: 120,
      text: 'In summary, HTTP/3 over QUIC uses UDP to avoid TCP packet delays.',
    },
  ])

  const alternatives = [
    {
      id: 'alt-1',
      title: 'HTTP/2 Deep Dive by ByteByteGo',
      duration: '15m',
      reason: 'High authority channel match',
    },
    {
      id: 'alt-2',
      title: 'Networking Fundamentals by FreeCodeCamp',
      duration: '45m',
      reason: 'Full interactive code walkthrough',
    },
  ]

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${String(mins)}:${secs < 10 ? '0' : ''}${String(secs)}`
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] p-4 space-y-4 max-w-7xl mx-auto">
      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <Link to={`/learn/${roadmapId ?? 'demo'}`}>
          <Button variant="ghost" size="sm">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Roadmap
          </Button>
        </Link>
        <h2 className="text-h3">Networking & Application Protocols</h2>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setShowAlternatives(true)
          }}
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Show Alternatives
        </Button>
      </div>

      {/* Main Learning Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 overflow-hidden">
        {/* Left Panel (~65% width) - Media / Content Player */}
        <div className="lg:col-span-2 space-y-4 flex flex-col justify-between">
          <LumoraPlayer
            title="HTTP/2 Multiplexing & Protocols"
            videoUrl="https://www.youtube.com/watch?v=yt_demo_1"
          />

          <Card className="p-4 space-y-2">
            <h3 className="text-h3">Lesson Overview: HTTP/2 Binary Framing</h3>
            <p className="text-body-sm">
              Learn how binary frames and multiplexed streams over a single TCP connection
              dramatically improve web performance.
            </p>
          </Card>
        </div>

        {/* Right Panel (~35% width) - Interactive Tabs */}
        <Card className="flex flex-col h-full overflow-hidden p-4">
          <div className="flex border-b pb-2 mb-4 space-x-4">
            <button
              onClick={() => {
                setActiveTab('TRANSCRIPT')
              }}
              className={`pb-1 text-sm font-semibold border-b-2 transition-colors ${
                activeTab === 'TRANSCRIPT' ? 'border-brand' : 'border-transparent text-secondary'
              }`}
            >
              Transcript
            </button>
            <button
              onClick={() => {
                setActiveTab('NOTES')
              }}
              className={`pb-1 text-sm font-semibold border-b-2 transition-colors ${
                activeTab === 'NOTES' ? 'border-brand' : 'border-transparent text-secondary'
              }`}
            >
              Notes
            </button>
            <button
              onClick={() => {
                setActiveTab('TUTOR')
              }}
              className={`pb-1 text-sm font-semibold border-b-2 transition-colors ${
                activeTab === 'TUTOR' ? 'border-brand' : 'border-transparent text-secondary'
              }`}
            >
              AI Tutor
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3">
            {activeTab === 'TRANSCRIPT' && (
              <div className="space-y-3">
                {segments.map((seg, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg cursor-pointer transition-colors border border-transparent hover:bg-brand-subtle"
                  >
                    <span className="text-xs font-mono font-semibold text-brand block mb-1">
                      [{formatTime(seg.start)} - {formatTime(seg.end)}]
                    </span>
                    <p className="text-body-xs">{seg.text}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'NOTES' && (
              <div className="space-y-3">
                <p className="text-body-sm">
                  Take personal notes for this lesson here. Notes sync to your workspace.
                </p>
              </div>
            )}

            {activeTab === 'TUTOR' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-brand">
                  <MessageCircle className="w-5 h-5" />
                  <span className="font-semibold text-sm">Ask Lumora Tutor</span>
                </div>
                <p className="text-body-xs">
                  Questions about this video are answered with exact timestamp citations.
                </p>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Bottom Action & Navigation Bar */}
      <div className="flex items-center justify-between border-t pt-4">
        <Link to={`/learn/${roadmapId ?? 'demo'}/item/${itemId ?? 'prev'}`}>
          <Button variant="ghost" size="sm">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Previous Item
          </Button>
        </Link>

        <Button
          variant={isCompleted ? 'secondary' : 'primary'}
          onClick={() => {
            setIsCompleted(!isCompleted)
          }}
        >
          <CheckCircle2 className="w-4 h-4 mr-2" />
          {isCompleted ? 'Completed' : 'Mark as Complete'}
        </Button>

        <Link to={`/learn/${roadmapId ?? 'demo'}/item/${itemId ?? 'next'}`}>
          <Button variant="primary" size="sm">
            Next Lesson
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </Link>
      </div>

      {/* Alternatives Modal */}
      {showAlternatives && (
        <div className="fixed inset-0 bg-canvas/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full p-6 space-y-4">
            <h3 className="text-h3">Alternative Resource Options</h3>
            <div className="space-y-3">
              {alternatives.map((alt) => (
                <div
                  key={alt.id}
                  className="p-3 border rounded-lg hover:border-brand-primary transition-colors cursor-pointer"
                >
                  <div className="flex justify-between items-start">
                    <h4 className="font-bold text-sm">{alt.title}</h4>
                    <span className="text-xs font-mono">{alt.duration}</span>
                  </div>
                  <p className="text-body-xs mt-1">{alt.reason}</p>
                </div>
              ))}
            </div>
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => {
                setShowAlternatives(false)
              }}
            >
              Close
            </Button>
          </Card>
        </div>
      )}
    </div>
  )
}
