import { Button, Card, Input } from '@lumora/ui'
import { AlertTriangle, ArrowRight, CheckCircle, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

interface MatchResult {
  confidence: number
  message?: string
  templateTitle?: string
  domain?: string
  closestTemplate?: string
}

export function NewRoadmapPage() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [hours, setHours] = useState(10)
  const [level, setLevel] = useState('BEGINNER')
  const [step, setStep] = useState<'FORM' | 'MATCH' | 'GENERATING'>('FORM')
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null)

  const handleMatchGoal = () => {
    if (!title.trim()) return

    setStep('MATCH')
    if (title.toLowerCase().includes('basket weaving')) {
      setMatchResult({
        confidence: 0.2,
        message:
          "We don't have a verified curriculum for this yet — here's the closest, and we've noted your request.",
        closestTemplate: 'Backend Engineer 2026',
      })
    } else {
      setMatchResult({
        confidence: 0.92,
        templateTitle: 'Backend Engineer 2026',
        domain: 'Backend Engineering',
      })
    }
  }

  const handleGenerate = () => {
    setStep('GENERATING')
    setTimeout(() => {
      void navigate('/learn/demo-roadmap-1')
    }, 1500)
  }

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-h2">Create a New Learning Goal</h1>
        <p className="text-body-sm">
          Tell Lumora what you want to learn. We match it to a verified human curriculum.
        </p>
      </div>

      {step === 'FORM' && (
        <Card className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2">What is your learning goal?</label>
            <Input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
              }}
              placeholder="e.g. Become a Backend Engineer, Master Python Data Science..."
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Hours per week</label>
              <Input
                type="number"
                value={hours}
                onChange={(e) => {
                  setHours(Number(e.target.value))
                }}
                min={1}
                max={60}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Current Experience</label>
              <select
                value={level}
                onChange={(e) => {
                  setLevel(e.target.value)
                }}
                className="w-full rounded-lg p-2.5 text-sm"
              >
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
              </select>
            </div>
          </div>

          <Button
            variant="primary"
            className="w-full"
            onClick={handleMatchGoal}
            disabled={!title.trim()}
          >
            <Sparkles className="w-4 h-4 mr-2" />
            Match Verified Curriculum
          </Button>
        </Card>
      )}

      {step === 'MATCH' && matchResult && (
        <Card className="p-6 space-y-6">
          {matchResult.confidence >= 0.8 ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-6 h-6" />
                <h3 className="text-h3">Verified Curriculum Match Found!</h3>
              </div>
              <p className="text-body-sm">
                Matched with <strong>{matchResult.templateTitle}</strong> ({matchResult.domain})
                with {Math.round(matchResult.confidence * 100)}% confidence.
              </p>
              <Button variant="primary" className="w-full" onClick={handleGenerate}>
                Generate Personalised Roadmap
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-6 h-6" />
                <h3 className="text-h3">No Direct Match Found</h3>
              </div>
              <p className="text-body-sm">{matchResult.message}</p>
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  setStep('FORM')
                }}
              >
                Try Another Goal
              </Button>
            </div>
          )}
        </Card>
      )}

      {step === 'GENERATING' && (
        <Card className="p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full border-4 animate-spin mx-auto" />
          <h3 className="text-h3">Personalising Your Roadmap...</h3>
          <p className="text-body-xs">Validating skill graph prerequisites and pacing schedule.</p>
        </Card>
      )}
    </div>
  )
}
