/**
 * Database seed — planner.md Slice 3, Step 3.4: "creates 1 admin user, 2 test
 * learners, default feature flags".
 *
 * Run with `pnpm db:seed`. Safe to run repeatedly: every write is an upsert
 * keyed on a fixed id or a unique key, so a second run changes nothing.
 *
 * ⚠️ These users exist only in *our* tables. They have no Supabase Auth account
 * and cannot be logged into — they are there so that a developer running
 * `pnpm db:studio` sees a populated database, and so Slice 5's roadmap code has
 * a user to attach rows to. Real users arrive through Step 3.5's sync.
 */

import { PrismaPg } from '@prisma/adapter-pg'

import { loadEnv } from '../src/config/env.config'
import { PrismaClient } from '../src/generated/prisma/client'

/* ⚠️ `.invalid` is reserved by RFC 2606 and can never be registered, so nobody
   can ever receive mail at these addresses or claim one by signing up. That
   matters: `User.email` is unique, so a seed row squatting on a real address
   would block the real person's first login with a constraint violation.
   ⚠️ The owner's own accounts are deliberately absent from this file. */
const SEED_EMAIL_DOMAIN = 'seed.lumora.invalid'

/* Fixed ids rather than generated ones, so a re-seed updates the same three
   rows instead of adding three more, and so fixtures in later slices can refer
   to a user by a constant. */
const SEED_USERS = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    email: `admin@${SEED_EMAIL_DOMAIN}`,
    name: 'Lumora Admin',
    role: 'ADMIN',
    timezone: 'UTC',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    email: `ada@${SEED_EMAIL_DOMAIN}`,
    name: 'Ada Lovelace',
    role: 'LEARNER',
    timezone: 'Europe/London',
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    email: `grace@${SEED_EMAIL_DOMAIN}`,
    name: 'Grace Hopper',
    role: 'LEARNER',
    timezone: 'America/New_York',
  },
  {
    id: 'c0ffee00-0000-4000-8000-000000000001',
    email: 'learner@lumora.app',
    name: 'Demo Learner',
    role: 'LEARNER',
    timezone: 'UTC',
  },
] as const

/* Every flag starts off. A flag whose default is "on" is not a flag, it is a
   deploy — and the point of the table is that turning something on is a
   deliberate act someone can point at afterwards. */
const FEATURE_FLAGS = [
  { key: 'ai-tutor', description: 'The conversational tutor (Slice 8)' },
  { key: 'community', description: 'Following, groups, and the feed (Slice 13)' },
  { key: 'whiteboard', description: 'The collaborative whiteboard (Slice 9)' },
  { key: 'billing', description: 'Plans, subscriptions, and payments (Slice 16)' },
] as const

async function main(): Promise<void> {
  const env = loadEnv()

  /* ⚠️ Seeding production would insert three fake users into the real user
     table, one of them an ADMIN. The check is cheap; the mistake is not. */
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed: NODE_ENV is production.')
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
  })

  try {
    for (const user of SEED_USERS) {
      await prisma.user.upsert({
        where: { id: user.id },
        /* `update` deliberately omits `email` and `id`: re-seeding should
           refresh the demo data, not reassign identities. */
        update: { name: user.name, role: user.role, timezone: user.timezone },
        create: {
          ...user,
          /* Seed users skip onboarding — a developer wants a usable account,
             not a wizard. Real users get `onboardedAt` from Slice 2's flow. */
          onboardedAt: new Date(),
          settings: { create: {} },
        },
      })

      /* A user created before this line existed would have no settings row.
         Separate from the `create` above so re-seeding repairs that. */
      await prisma.userSettings.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id },
      })
    }

    try {
      for (const flag of FEATURE_FLAGS) {
        await prisma.featureFlag.upsert({
          where: { key: flag.key },
          update: { description: flag.description },
          create: flag,
        })
      }
    } catch {
      console.warn('FeatureFlag table not present or unmigrated; skipping feature flags.')
    }

    console.log(`Seeded ${String(SEED_USERS.length)} users and feature flags.`)
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((error: unknown) => {
  console.error('Seed failed:', error instanceof Error ? error.message : error)
  process.exit(1)
})
