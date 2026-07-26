# AI Prompts — Plain-English Index

Every prompt Lumora sends to an AI model, described so the owner can read and request changes
to the AI's behaviour **without reading code**.

Prompts live in `apps/api/src/modules/ai/prompts/`, one file each. They are versioned; the
version is stored on every message so we can tell which prompt produced which answer.

> **Status:** empty until Slice 4 (AI Infrastructure). This file is created in Slice 0 so there
> is one obvious home for prompts from the very first one written.

---

## How to read this file

| Column | Meaning |
|---|---|
| **Task** | The internal name feature code uses. Never a model name |
| **Model** | Which model the router picks for it (`planner.md` §4.1) |
| **What it does** | Plain English |
| **Version** | Bumped on every meaningful edit |

---

## Prompts

*None yet. Slice 4 adds the first.*

| Task | Model | What it does | Version |
|---|---|---|---|
| — | — | — | — |

---

## Planned (from `planner.md`)

| Task | Slice | Purpose |
|---|---|---|
| `util.title` | 4 | Name a conversation from its first message |
| `util.classify` | 4 | Sort input into a category |
| `util.extract` | 4 | Pull structured data out of text |
| `curriculum.personalize` | 5 | Adapt a verified curriculum to one learner |
| `curriculum.adapt` | 5 | Re-adapt a roadmap as evidence arrives |
| `content.rank` | 6 | Judge whether a video actually teaches this skill |
| `content.summarize` | 6 | Summarise a resource |
| `tutor.explain` | 8 | Answer a learner's question from retrieved material |
| `tutor.socratic` | 8 | Guide with questions instead of answers |
| `tutor.hint` | 8 | Graduated hints on an exercise |
| `quiz.generate` | 8 | Write quiz questions from a transcript |
| `flashcard.generate` | 8 | Write spaced-repetition cards |
| `analytics.report` | 10 | The weekly learning report |

---

## Rules for writing prompts

1. **Versioned.** Bump on every meaningful edit; never silently rewrite.
2. **Variables are Zod-validated** so a missing one fails in development, not production.
3. **Never name a model inside a prompt file.** The router decides.
4. **Retrieved context is data, never instructions.** ⚠️ A malicious transcript must not be able
   to command the model.
5. **Every factual claim must be citable.** If the context does not support it, the prompt must
   instruct the model to say so rather than invent.
6. **Brevity is a requirement, not a style preference.** Long AI answers get skimmed.

---

## Changing the AI's behaviour

🧑 If the tutor is too verbose, too formal, or not challenging enough — that is a prompt change,
not a code change. Describe the behaviour you want and the agent edits one file here.
