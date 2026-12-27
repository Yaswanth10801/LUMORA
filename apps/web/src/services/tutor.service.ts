import { API_BASE, getAuthHeaders } from '../lib/apiBase'

export type TutorMode = 'EXPLAIN' | 'SOCRATIC' | 'ELI5' | 'DEEP_DIVE' | 'DEBUG' | 'REVIEW'

export interface ChatTutorParams {
  sessionId?: string | undefined
  query: string
  mode?: TutorMode | undefined
  resourceId?: string | undefined
  currentSec?: number | undefined
  signal?: AbortSignal | undefined
  courseContext?: string | undefined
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

export interface TutorAttachmentItem {
  id: string
  name: string
  size: number
  type: string
}

export interface TutorMessageItem {
  id: string
  sender: 'USER' | 'TUTOR'
  content: string
  mode: TutorMode
  startSec?: number | undefined
  citations?: CitationItem[] | undefined
  createdAt: string
  attachments?: TutorAttachmentItem[] | undefined
  savedNoteId?: string | undefined
  savedNoteTitle?: string | undefined
}

export interface TutorSessionItem {
  id: string
  title: string
  mode?: TutorMode | undefined
  resourceId?: string | null | undefined
  createdAt: string
  updatedAt: string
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

async function getHeaders(): Promise<Record<string, string>> {
  return getAuthHeaders()
}

export const tutorApiService = {
  async chat(params: ChatTutorParams): Promise<ChatTutorResponse> {
    const headers = await getHeaders()
    const { signal, ...body } = params
    const res = await fetch(`${API_BASE}/tutor/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      ...(signal === undefined ? {} : { signal }),
    })
    if (!res.ok) throw new Error('Failed to send tutor message')
    return (await res.json()) as ChatTutorResponse
  },

  async getMessages(sessionId: string): Promise<TutorMessageItem[]> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/tutor/sessions/${sessionId}/messages`, { headers })
    if (!res.ok) throw new Error('Failed to fetch session messages')
    return (await res.json()) as TutorMessageItem[]
  },

  async getSessions(): Promise<TutorSessionItem[]> {
    try {
      const headers = await getHeaders()
      const res = await fetch(`${API_BASE}/tutor/sessions`, { headers })
      if (!res.ok) return []
      return (await res.json()) as TutorSessionItem[]
    } catch {
      return []
    }
  },

  async deleteSession(sessionId: string): Promise<boolean> {
    try {
      const headers = await getHeaders()
      const res = await fetch(`${API_BASE}/tutor/sessions/${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
        headers,
      })
      return res.ok
    } catch {
      return false
    }
  },

  async generateQuiz(resourceId: string): Promise<QuizResponse> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/tutor/quiz/generate`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ resourceId }),
    })
    if (!res.ok) throw new Error('Failed to generate quiz')
    return (await res.json()) as QuizResponse
  },

  async submitQuiz(
    quizId: string,
    answers: { questionId: string; selectedOption: number }[],
  ): Promise<QuizSubmitResult> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/tutor/quiz/submit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ quizId, answers }),
    })
    if (!res.ok) throw new Error('Failed to submit quiz')
    return (await res.json()) as QuizSubmitResult
  },

  async getDueFlashcards(): Promise<FlashcardItem[]> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/tutor/flashcards/due`, { headers })
    if (!res.ok) throw new Error('Failed to fetch due flashcards')
    return (await res.json()) as FlashcardItem[]
  },

  async reviewFlashcard(
    flashcardId: string,
    rating: 'AGAIN' | 'HARD' | 'GOOD' | 'EASY',
  ): Promise<void> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/tutor/flashcards/review`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ flashcardId, rating }),
    })
    if (!res.ok) throw new Error('Failed to submit flashcard review')
  },

  async getMemories(): Promise<LearningMemoryItem[]> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/tutor/memories`, { headers })
    if (!res.ok) throw new Error('Failed to fetch memories')
    return (await res.json()) as LearningMemoryItem[]
  },

  async deleteMemory(memoryId: string): Promise<void> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/tutor/memories/${memoryId}`, {
      method: 'DELETE',
      headers,
    })
    if (!res.ok) throw new Error('Failed to delete memory')
  },
}
