import React, { useState, useEffect } from 'react'

import { tutorApiService, type FlashcardItem } from '../../services/tutor.service'

export const FlashcardQueue: React.FC = () => {
  const [cards, setCards] = useState<FlashcardItem[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  const [loading, setLoading] = useState(true)

  const fetchDueCards = async () => {
    setLoading(true)
    try {
      const queue = await tutorApiService.getDueFlashcards()
      setCards(queue)
    } catch {
      // Fallback due cards
      setCards([
        {
          id: 'fc-1',
          front: 'Is HTTP GET idempotent?',
          back: 'Yes. GET requests retrieve data without altering server state.',
          dueDate: new Date().toISOString(),
          interval: 1,
        },
        {
          id: 'fc-2',
          front: 'What is the purpose of Reciprocal Rank Fusion (RRF)?',
          back: 'Combines vector similarity and keyword search ranks into a unified score.',
          dueDate: new Date().toISOString(),
          interval: 1,
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchDueCards()
  }, [])

  const handleRating = async (rating: 'AGAIN' | 'HARD' | 'GOOD' | 'EASY') => {
    const activeCard = cards[currentIndex]
    if (!activeCard) return

    try {
      await tutorApiService.reviewFlashcard(activeCard.id, rating)
    } catch {
      // Ignore rating error in offline mode
    }

    setShowAnswer(false)
    if (currentIndex + 1 < cards.length) {
      setCurrentIndex(currentIndex + 1)
    } else {
      setCards([])
    }
  }

  const currentCard = cards[currentIndex]

  if (loading) return null

  return (
    <div
      className="card flashcard-queue-card"
      style={{
        padding: '20px',
        borderRadius: '16px',
        background: 'rgb(var(--bg-elevated))',
        border: '1px solid rgb(var(--border-default))',
        marginBottom: '24px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
        <strong style={{ color: 'rgb(var(--text-brand))' }}>🧠 Spaced Repetition Flashcards</strong>
        <span className="badge badge--brand" style={{ fontSize: '0.75rem' }}>
          {cards.length} due today
        </span>
      </div>

      {!currentCard ? (
        <p style={{ margin: 0, color: 'rgb(var(--text-secondary))' }}>
          🎉 You are all caught up on your flashcard reviews for today!
        </p>
      ) : (
        <div
          style={{
            background: 'rgb(var(--bg-surface))',
            padding: '16px',
            borderRadius: '12px',
            textAlign: 'center',
          }}
        >
          <p
            style={{
              fontSize: '1rem',
              fontWeight: 600,
              color: 'rgb(var(--text-primary))',
              marginBottom: '16px',
            }}
          >
            {currentCard.front}
          </p>

          {showAnswer ? (
            <div>
              <p
                style={{
                  fontSize: '0.9375rem',
                  color: 'rgb(var(--text-secondary))',
                  marginBottom: '16px',
                  fontStyle: 'italic',
                }}
              >
                {currentCard.back}
              </p>

              <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn--danger btn--xs"
                  onClick={() => {
                    void handleRating('AGAIN')
                  }}
                >
                  Again
                </button>
                <button
                  type="button"
                  className="btn btn--warning btn--xs"
                  onClick={() => {
                    void handleRating('HARD')
                  }}
                >
                  Hard
                </button>
                <button
                  type="button"
                  className="btn btn--primary btn--xs"
                  onClick={() => {
                    void handleRating('GOOD')
                  }}
                >
                  Good
                </button>
                <button
                  type="button"
                  className="btn btn--success btn--xs"
                  onClick={() => {
                    void handleRating('EASY')
                  }}
                >
                  Easy
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => {
                setShowAnswer(true)
              }}
            >
              Show Answer
            </button>
          )}
        </div>
      )}
    </div>
  )
}
