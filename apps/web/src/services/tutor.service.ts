export type TutorMode = 'EXPLAIN' | 'SOCRATIC' | 'ELI5' | 'DEEP_DIVE' | 'DEBUG' | 'REVIEW'

export interface ChatTutorParams {
  sessionId?: string | undefined
  query: string
  mode?: TutorMode | undefined
  resourceId?: string | undefined
  currentSec?: number | undefined
}

export interface CitationItem {
  markerIndex: number
  chunkId: string
  quote: string
}

export interface ChatTutorResponse {
  sessionId: string
  reply: string
  mode: TutorMode
  citations: CitationItem[]
}

export interface TutorMessageItem {
  id: string
  sender: 'USER' | 'TUTOR'
  content: string
  mode: TutorMode
  startSec?: number | undefined
  citations?: CitationItem[] | undefined
  createdAt: string
}

export interface QuizQuestionItem {
  id: string
  prompt: string
  options: string[]
  type: string
}

export interface QuizResponse {
  quizId: string
  title: string
  questions: QuizQuestionItem[]
}

export interface QuizAnswerBreakdown {
  questionId: string
  prompt: string
  selectedOption: number
  correctOption: number
  isCorrect: boolean
  explanation: string
  correctExplanation: string
}

export interface QuizSubmitResult {
  attemptId: string
  scorePct: number
  correctCount: number
  totalQuestions: number
  answerBreakdown: QuizAnswerBreakdown[]
}

export interface FlashcardItem {
  id: string
  front: string
  back: string
  dueDate: string
  interval: number
}

export interface LearningMemoryItem {
  id: string
  category: 'preference' | 'strength' | 'weakness' | 'misconception' | 'background'
  content: string
  confidence: number
  createdAt: string
}

const API_BASE = '/api/v1'

export const tutorApiService = {
  async chat(params: ChatTutorParams): Promise<ChatTutorResponse> {
    const res = await fetch(`${API_BASE}/tutor/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
    if (!res.ok) throw new Error('Failed to send tutor message')
    return (await res.json()) as ChatTutorResponse
  },

  async getMessages(sessionId: string): Promise<TutorMessageItem[]> {
    const res = await fetch(`${API_BASE}/tutor/sessions/${sessionId}/messages`)
    if (!res.ok) throw new Error('Failed to fetch session messages')
    return (await res.json()) as TutorMessageItem[]
  },

  async generateQuiz(resourceId: string): Promise<QuizResponse> {
    const res = await fetch(`${API_BASE}/tutor/quiz/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resourceId }),
    })
    if (!res.ok) throw new Error('Failed to generate quiz')
    return (await res.json()) as QuizResponse
  },

  async submitQuiz(
    quizId: string,
    answers: { questionId: string; selectedOption: number }[],
  ): Promise<QuizSubmitResult> {
    const res = await fetch(`${API_BASE}/tutor/quiz/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quizId, answers }),
    })
    if (!res.ok) throw new Error('Failed to submit quiz')
    return (await res.json()) as QuizSubmitResult
  },

  async getDueFlashcards(): Promise<FlashcardItem[]> {
    const res = await fetch(`${API_BASE}/tutor/flashcards/due`)
    if (!res.ok) throw new Error('Failed to fetch flashcards')
    return (await res.json()) as FlashcardItem[]
  },

  async reviewFlashcard(
    flashcardId: string,
    rating: 'AGAIN' | 'HARD' | 'GOOD' | 'EASY',
  ): Promise<FlashcardItem> {
    const res = await fetch(`${API_BASE}/tutor/flashcards/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ flashcardId, rating }),
    })
    if (!res.ok) throw new Error('Failed to record flashcard review')
    return (await res.json()) as FlashcardItem
  },

  async getMemories(): Promise<LearningMemoryItem[]> {
    const res = await fetch(`${API_BASE}/tutor/memories`)
    if (!res.ok) throw new Error('Failed to fetch user memories')
    return (await res.json()) as LearningMemoryItem[]
  },

  async deleteMemory(memoryId: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/tutor/memories/${memoryId}`, {
      method: 'DELETE',
    })
    return res.ok
  },
}
