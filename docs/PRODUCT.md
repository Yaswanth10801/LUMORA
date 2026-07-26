# Lumora — Product Definition

> Frozen in Slice 0. This is the reference to argue against when scope creep appears.
> Copied verbatim from `planner.md` Part 1. If they ever diverge, `planner.md` wins.

---


## 1.1 The product, in one paragraph

🧑 **In plain English:**
Lumora is a website where a person types what they want to learn — for example "I want to
become a backend engineer" — and Lumora builds them a real, structured course. Not a random
list of links. A proper curriculum with a correct order, drawn from trusted sources, filled
with real YouTube videos and documentation. As the person learns, an AI tutor sits beside
them. The tutor has actually "watched" the video they are watching, so it can answer
questions about that exact lesson, quote the exact minute it was said, quiz them, make
flashcards, and notice which topics they keep getting wrong. Over months, Lumora remembers
everything they have learned and adapts the path. It is the difference between "here are
some videos" and "here is your personal school."

## 1.2 The one-sentence positioning

> Lumora is an **AI Learning Operating System**: goal → verified curriculum → personalised
> path → AI tutor → practice → revision → mastery.

## 1.3 What Lumora is NOT

| Not this | Why it matters |
|---|---|
| Not a chatbot with a nice wrapper | The curriculum engine is the product; chat is a feature |
| Not a YouTube summariser | YouTube is one source among many, not the platform |
| Not an AI that invents roadmaps from thin air | Roadmaps come from **verified templates**, AI only personalises them |
| Not a Chrome Extension | The extension is already built and is now an optional companion. **We do not touch it.** |
| Not a mobile app (yet) | Postponed until the web platform is mature |

## 1.4 The core loop (memorise this)

```
   ┌──────────────────────────────────────────────────────────┐
   │                                                          │
   │   1. GOAL          "I want to become a backend engineer" │
   │        ↓                                                 │
   │   2. VERIFIED      A human-vetted curriculum template     │
   │      CURRICULUM    is selected (not AI-invented)          │
   │        ↓                                                 │
   │   3. PERSONALISE   AI trims/reorders it based on what     │
   │                    the learner already knows              │
   │        ↓                                                 │
   │   4. LEARN         Embedded video + docs + reading        │
   │        ↓                                                 │
   │   5. AI TUTOR      Answers using the actual transcript,   │
   │                    with citations to the timestamp        │
   │        ↓                                                 │
   │   6. PRACTICE      Auto-generated quizzes + exercises     │
   │        ↓                                                 │
   │   7. REVISION      Spaced-repetition flashcards           │
   │        ↓                                                 │
   │   8. MASTERY       Measured, then the path adapts ────────┘
   │                                                          │
   └──────────────────────────────────────────────────────────┘
```

## 1.5 Who it is for (personas)

| Persona | Name | Situation | What they need from Lumora |
|---|---|---|---|
| P1 | **The Career Switcher** | 26, non-tech job, wants to become a developer | A trustworthy path, proof of progress, no wasted months |
| P2 | **The Student** | 19, university, exams coming | Fast comprehension, quizzes, revision before exams |
| P3 | **The Upskiller** | 31, already an engineer, learning AI/ML | Skip the basics, deep-dive fast, cite sources |
| P4 | **The Self-Learner** | 16, curious, no money | Free tier, gamified, keeps them coming back |

Every feature we build must serve at least one persona. If it serves none, it does not ship.

## 1.6 The five differentiators (protect these)

1. **Verified curriculum, not hallucinated roadmaps.**
2. **AI that has read the actual learning material** (RAG over transcripts), with citations.
3. **Long-term learning memory** — the AI knows what you learned three months ago.
4. **One unified workspace** — notes, highlights, flashcards, quizzes, all connected.
5. **Measurable mastery** that feeds back into the curriculum automatically.

---

