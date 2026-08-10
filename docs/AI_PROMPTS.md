# AI Prompts — Plain-English Index

Every prompt Lumora sends to an AI model, described so the owner can read and request changes
to the AI's behaviour **without reading code**.

Prompts live in `apps/api/src/modules/ai/prompts/`, one file each. They are versioned; the
version is stored on every message so we can tell which prompt produced which answer.

---

## How to read this file

| Column | Meaning |
|---|---|
| **Task** | The internal name feature code uses. Never a model name |
| **Model** | Which model the router picks for it (`planner.md` §4.1) |
| **What it does** | Plain English |
| **Version** | Bumped on every meaningful edit |

---

## Active Prompts (Slice 4)

| Task | Model | What it does | Version |
|---|---|---|---|
| `tutor.explain` | Claude Sonnet 5 | Explains a concept matched to learner level with context citations | 1 |
| `util.title` | Claude Haiku 4.5 | Generates a short 3-6 word title for a conversation | 1 |
| `util.classify` | Claude Haiku 4.5 | Categorises user messages into intent buckets | 1 |
| `util.extract` | Claude Haiku 4.5 | Pulls core technical concepts out of text | 1 |

---

## Planned (from `planner.md`)

| Task | Slice | Purpose |
|---|---|---|
| `curriculum.personalize` | 5 | Adapt a verified curriculum to one learner |
| `curriculum.adapt` | 5 | Re-adapt a roadmap as evidence arrives |
| `content.rank` | 6 | Judge whether a video actually teaches this skill |
| `content.summarize` | 6 | Summarise a resource |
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
