# Coding Standards

**Binding.** Violating these is a defect even if the code works.
Source: `planner.md` Part 0.2 and Part 4.1.

---

## The twelve non-negotiables

| # | Rule |
|---|---|
| 1 | **TypeScript everywhere**, `strict: true`. No `.js` in `apps/` or `packages/` |
| 2 | **`any` is banned.** Use `unknown` and narrow it |
| 3 | **No secrets in code.** Env vars only. ⚠️ Never a `VITE_`-prefixed secret |
| 4 | **Every endpoint validates input with Zod** before touching the database |
| 5 | **Every database change is a migration file.** Never edit the DB by hand |
| 6 | **Every list endpoint is paginated.** 20 default, 100 max |
| 7 | **Every user-owned row is filtered by `userId` server-side** |
| 8 | **Frontend never calls Supabase for business data** — only the API |
| 9 | **No AI model name in feature code.** Route by task name |
| 10 | **Errors are typed. No stack traces to the browser** |
| 11 | **No colour literals outside `palette.css`** |
| 12 | **Accessibility is not optional.** Keyboard-reachable, accessibly named |

---

## Naming

| Thing | Convention | Example |
|---|---|---|
| Folders | kebab-case | `curriculum-engine/` |
| React components | PascalCase file + export | `RoadmapCard.tsx` |
| Hooks | camelCase, `use` prefix | `useRoadmap.ts` |
| NestJS files | `name.type.ts` | `tutor.service.ts` |
| Zod schemas | `nameSchema` | `createRoadmapSchema` |
| Types | PascalCase | `type Roadmap = {...}` |
| Prisma models | PascalCase singular | `model Roadmap` |
| DB columns | camelCase | `createdAt` |
| API routes | kebab-case plural | `/api/v1/learning-items` |
| Env vars | SCREAMING_SNAKE | `OPENROUTER_API_KEY` |
| Unit tests | `*.spec.ts` | `tutor.service.spec.ts` |
| E2E tests | `*.e2e.spec.ts` | `signup.e2e.spec.ts` |

---

## TypeScript

### Prefer `unknown` over `any`

```ts
// ✗ banned
function parse(data: any) { return data.items }

// ✓ correct
function parse(data: unknown) {
  const parsed = responseSchema.parse(data)
  return parsed.items
}
```

### Type imports are explicit

```ts
import { type Roadmap, createRoadmap } from './roadmap'
```

### No non-null assertions

```ts
// ✗ banned — `!` is a lie to the compiler
const user = users.find((u) => u.id === id)!

// ✓ correct
const user = users.find((u) => u.id === id)
if (!user) throw new NotFoundError('USER_NOT_FOUND', 'That user does not exist.')
```

`noUncheckedIndexedAccess` is on, so `array[0]` is `T | undefined`. Handle it.

---

## Backend

### Controllers are thin

Controllers parse, delegate, and return. All logic lives in services.

```ts
@Post()
async create(@CurrentUser() user: User, @Body() body: unknown) {
  const dto = createRoadmapSchema.parse(body)
  return this.roadmapService.create(user.id, dto)
}
```

### Ownership is checked server-side, always

```ts
// ✗ a data breach waiting to happen
async findOne(id: string) {
  return this.prisma.roadmap.findUnique({ where: { id } })
}

// ✓ correct — userId comes from the verified JWT, never from the request body
async findOne(userId: string, id: string) {
  const roadmap = await this.prisma.roadmap.findFirst({ where: { id, userId } })
  if (!roadmap) throw new NotFoundError('ROADMAP_NOT_FOUND', "That roadmap doesn't exist.")
  return roadmap
}
```

⚠️ Return `NOT_FOUND` rather than `FORBIDDEN` for another user's row — `FORBIDDEN` confirms the
row exists, which leaks information.

### Errors are typed

```ts
throw new NotFoundError('ROADMAP_NOT_FOUND', "That roadmap doesn't exist.")
```

Never throw a raw `Error` from a service. Never let a Prisma or third-party error reach the
global filter unwrapped.

### Response shape — no exceptions

```ts
{ data: T, meta?: { page, limit, total, hasMore } }
{ error: { code, message, details?, requestId } }
```

---

## Frontend

### Data fetching is TanStack Query, never raw `useEffect`

```ts
// ✓
const { data, isLoading, error } = useQuery({
  queryKey: ['roadmaps', roadmapId],
  queryFn: () => sdk.roadmaps.get(roadmapId),
})
```

Query keys are arrays. Mutations invalidate the exact affected keys, never the whole cache.

### Every screen handles four states

Loading (skeleton shaped like the content), empty (explanation + action), error (plain language
+ retry), success. ⚠️ A screen missing the empty or error state is incomplete.

### Components never name a colour

```tsx
// ✗ breaks the palette swap
<div className="bg-indigo-500">

// ✓
<div className="bg-brand-primary">
```

### Components never write their own glass

Pick an elevation level from `planner.md` Part 12.4 and use the named recipe.

---

## Testing

| Layer | Tool | Requirement |
|---|---|---|
| Services | Vitest | Every non-trivial function; ≥70% on `src/modules/**` |
| Endpoints | Vitest + Supertest | Happy path, unauthorised, invalid input |
| Components | Vitest + RTL | Behaviour, never implementation details |
| Flows | Playwright | One per major user journey |

Test behaviour, not internals:

```ts
// ✗ tests the implementation
expect(wrapper.state('isOpen')).toBe(true)

// ✓ tests what the user experiences
expect(screen.getByRole('dialog')).toBeVisible()
```

⚠️ **Never delete or skip a test to make CI pass.** Fix the code or fix the test.

---

## Git

- Branch per slice: `slice/03-backend-platform`
- Conventional Commits: `feat(api): add roadmap generation endpoint`
- Types: `feat` `fix` `refactor` `test` `docs` `chore` `perf` `build` `ci` `wip`
- `wip` is only for handoff commits (`AI_FOLLOWER.md` §2.4)
- One PR per slice, with every acceptance test listed and ticked
- `main` is always deployable. Never commit to it directly

---

## Comments

Comment **why**, not **what**. The code already says what.

```ts
// ✗
// increment the counter
count++

// ✓
// YouTube's quota resets at midnight Pacific, not UTC — hence the offset.
const resetAt = startOfDayInTimezone('America/Los_Angeles')
```

Every ⚠️ trap discovered during development gets a comment so the next person does not
rediscover it the hard way.
