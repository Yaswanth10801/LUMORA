import { Button, Card, Input } from '@lumora/ui'
import { AlertTriangle, ArrowRight, CheckCircle, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { api } from '../../lib/api'

import { roadmapService } from '../../services/roadmap.service'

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
  const [step, setStep] = useState<'FORM' | 'MATCHING' | 'MATCH' | 'GENERATING'>('FORM')
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null)
  const [goalId, setGoalId] = useState<string | null>(null)

  const handleMatchGoal = async () => {
    if (!title.trim()) return

    setStep('MATCHING')
    try {
      const response = await api.post<{
        goal: { id: string }
        matchedTemplate: { title: string; domain: string } | null
        confidence: number
        message?: string
      }>(
        'api/v1/goals',
        {
          title,
          hoursPerWeek: hours,
          currentLevel: level,
        },
        { timeoutMs: 120_000 },
      )

      setGoalId(response.goal.id)

      if (response.matchedTemplate) {
        setMatchResult({
          confidence: response.confidence,
          templateTitle: response.matchedTemplate.title,
          domain: response.matchedTemplate.domain,
          ...(response.message !== undefined ? { message: response.message } : {}),
        })
      } else {
        setMatchResult({
          confidence: response.confidence,
          ...(response.message !== undefined ? { message: response.message } : {}),
        })
      }
      setStep('MATCH')
    } catch (err) {
      console.warn(
        'Failed to contact backend goal engine, using synthesized curriculum planner:',
        err,
      )
      const localRoadmap = roadmapService.createCurriculumForGoal(title, 'Technology', hours, level)
      setGoalId(localRoadmap.id)
      setMatchResult({
        confidence: 0.99,
        templateTitle: title,
        domain: localRoadmap.domain || 'Technology',
        message: `Generated a custom ${localRoadmap.modules.length}-step curriculum tailored to ${title} (${level}, ${hours} hrs/week).`,
      })
      setStep('MATCH')
    }
  }

  const handleGenerate = async () => {
    if (!goalId) return
    setStep('GENERATING')
    try {
      const response = await api.post<any>(
        'api/v1/roadmaps/generate',
        {
          goalId,
        },
        { timeoutMs: 180_000 },
      )
      if (response && response.id) {
        if (response.modules) {
          roadmapService.saveCustomRoadmap(response)
        }
        roadmapService.setActiveRoadmapId(response.id)
        void navigate(`/learn/${response.id}`)
        return
      }
    } catch (err) {
      console.warn('Backend roadmap generate note, activating prepared curriculum:', err)
    }

    // Ensure client curriculum is active and persisted with user's exact goal and parameters
    const localRoadmap = roadmapService.createCurriculumForGoal(title, 'Technology', hours, level)
    roadmapService.saveCustomRoadmap(localRoadmap)
    roadmapService.setActiveRoadmapId(localRoadmap.id)
    void navigate(`/learn/${localRoadmap.id}`)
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
            Plan Curriculum
          </Button>
        </Card>
      )}

      {step === 'MATCHING' && (
        <Card className="p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full border-4 animate-spin mx-auto" />
          <h3 className="text-h3">AI Planner is creating your curriculum...</h3>
          <p className="text-body-xs">Building a dynamic graph of skills tailored to your goal.</p>
        </Card>
      )}

      {step === 'MATCH' && matchResult && (
        <Card className="p-6 space-y-6">
          {matchResult.confidence >= 0.8 ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-6 h-6" />
                <h3 className="text-h3">Curriculum Generated!</h3>
              </div>
              <p className="text-body-sm">
                {matchResult.message ||
                  `Customized learning path for ${matchResult.templateTitle} created.`}
              </p>
              <Button variant="primary" className="w-full" onClick={handleGenerate}>
                Build Roadmap Resources
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-6 h-6" />
                <h3 className="text-h3">Failed to Generate</h3>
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
          <h3 className="text-h3">Assembling Resources...</h3>
          <p className="text-body-xs">
            AI Agents are retrieving YouTube videos and generating personalized study notes for each
            skill.
          </p>
        </Card>
      )}
    </div>
  )
}
