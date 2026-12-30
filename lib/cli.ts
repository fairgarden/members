import { spawnSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { and, desc, eq, gte, like } from 'drizzle-orm'
import { toEntry } from '@fairgarden/policy/drizzle'
import { oneAtATime } from './changes.ts'
import { describeKeys, replaceKeys, resealKeys } from './client-keys.ts'
import { takeMembers } from './committee-results.ts'
import { openConnection, type Connection, type Transaction } from './db.ts'
import { keepWithMember } from './meetings.ts'
import { settle } from './people.ts'
import { hold } from './revocations.ts'
import { declaredMigrations, migrate, readMigrations, rollback, status } from '@fairgarden/distribution/migrations'
import { applications, committees, members, policyDecisions, positionSites } from './schema.ts'
import { committeeNamed, isSeatOn } from './seats.ts'

/**
 * `pnpm db:*`, run by Node itself (it strips the types), so everything this
 * imports keeps to syntax Node can strip.
 */

const ROOT = path.resolve(import.meta.dirname, '..')
// Where they are, and the journal table and lock they run under: package.json says.
const MIGRATIONS = declaredMigrations(ROOT)!

// The same files Next reads, highest precedence first; the environment wins.
const loadEnv = () => {
  const mode = process.env.NODE_ENV ?? 'development'
  for (const file of [`.env.${mode}.local`, '.env.local', `.env.${mode}`, '.env']) {
    try {
      process.loadEnvFile(path.join(ROOT, file))
    } catch {
      // not there
    }
  }
}

const withConnection = async <T>(fn: (connection: Connection) => Promise<T>): Promise<T> => {
  const connection = await openConnection({ autoMigrate: false })
  console.error(`Using the ${connection.describe}`)
  try {
    return await fn(connection)
  } finally {
    await connection.close()
  }
}

const USAGE = `Usage:
  pnpm db:status                     what has run, and what is pending
  pnpm db:migrate                    apply pending migrations
  pnpm db:rollback [--steps N]       roll back the latest N migrations (default 1)
  pnpm db:rollback --to TAG          roll back everything after TAG (0 for all)
  pnpm db:generate --name NAME       write the next migration from lib/schema.ts

  pnpm keys list [--tenant HOST]     the keys members signs in to a site's id service with
  pnpm keys rotate [--tenant HOST | --all-tenants]
                                     replace them before their time: the next one is published for a
                                     day, then used
  pnpm keys rotate --retire          after a leak: do away with them now. Either needs only the
                                     database: the running service makes the new ones
  pnpm keys reseal                   encrypt again, with the FG_MEMBERS_SECRET in use, every tenant's
                                     keys that the one before it encrypted, so that one can be let go.
                                     Happens by itself as people sign in; needs both secrets

  pnpm policy:log [--subject SUB] [--decision NAME] [--since 24h] [--limit N] [--tenant HOST]
                                     decisions, as OPA decision log JSON lines

  pnpm members add --sub SUB --email EMAIL [--name NAME] [--status active|probationary] [--role ROLE...] [--tenant HOST]
                                     make someone a member without asking the
                                     policy: the founders, when the rules for
                                     joining need members to exist already
`

/** `--tenant`, or the one tenant `FG_TENANT` names; read once the env files are loaded. */
const tenantOf = (given: string | undefined): string => {
  const tenant = (given ?? process.env.FG_TENANT)?.trim().toLowerCase()
  if (!tenant) throw new Error('Which tenant? Pass --tenant HOST, or set FG_TENANT.')
  return tenant
}

const commands: Record<string, (args: string[]) => Promise<void>> = {
  async 'db status'() {
    await withConnection(async ({ pool }) => {
      const rows = await status(pool, MIGRATIONS.directory, MIGRATIONS)
      for (const row of rows) {
        const when = row.appliedAt ? row.appliedAt.toISOString() : ''
        const down = row.reversible ? '' : ' (no down migration)'
        console.log(`${row.state.padEnd(8)} ${row.tag}${down} ${when}`.trimEnd())
      }
    })
  },

  async 'db migrate'() {
    await withConnection(async ({ pool }) => {
      const applied = await migrate(pool, MIGRATIONS.directory, MIGRATIONS)
      console.log(applied.length ? `Applied ${applied.join(', ')}` : 'Already up to date')
    })
  },

  async 'db rollback'(args) {
    const { values } = parseArgs({
      args,
      options: { steps: { type: 'string' }, to: { type: 'string' } },
    })
    await withConnection(async ({ pool }) => {
      const rolledBack = await rollback(pool, MIGRATIONS.directory, MIGRATIONS, {
        steps: values.steps ? Number(values.steps) : undefined,
        to: values.to,
      })
      console.log(rolledBack.length ? `Rolled back ${rolledBack.join(', ')}` : 'Nothing to roll back')
    })
  },

  async 'db generate'(args) {
    const result = spawnSync('drizzle-kit', ['generate', ...args], {
      cwd: ROOT,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    })
    if (result.status !== 0) process.exit(result.status ?? 1)

    // drizzle-kit only writes the way forward; leave a place for the way back.
    for (const { tag, down } of readMigrations(MIGRATIONS.directory)) {
      const file = path.join(MIGRATIONS.directory, `${tag}.down.sql`)
      if (down || existsSync(file)) continue
      writeFileSync(
        file,
        `-- Undoes ${tag}.sql. drizzle-kit does not write these; until the\n` +
          `-- statements below are filled in, this migration cannot be rolled back.\n` +
          `-- Separate statements with a line reading: --> statement-breakpoint\n`
      )
      console.log(`Write the rollback for ${tag} in drizzle/${tag}.down.sql`)
    }
  },
}

Object.assign(commands, {
  async 'policy log'(args: string[]) {
    const { values } = parseArgs({
      args,
      options: {
        subject: { type: 'string' },
        decision: { type: 'string' },
        since: { type: 'string' },
        limit: { type: 'string', default: '100' },
        tenant: { type: 'string' },
      },
    })
    const tenant = tenantOf(values.tenant)
    await withConnection(async ({ database }) => {
      const conditions = [
        eq(policyDecisions.tenant, tenant),
        values.subject ? eq(policyDecisions.subject, values.subject) : undefined,
        values.decision ? like(policyDecisions.path, `%/${values.decision}`) : undefined,
        values.since ? gte(policyDecisions.decidedAt, since(values.since)) : undefined,
      ].filter((condition) => condition !== undefined)
      const rows = await database
        .select()
        .from(policyDecisions)
        .where(and(...conditions))
        .orderBy(desc(policyDecisions.decidedAt), desc(policyDecisions.id))
        .limit(Number(values.limit))
      // OPA's own decision log format, one per line, oldest first.
      for (const row of rows.reverse()) console.log(JSON.stringify(toEntry(row)))
    })
  },
})

Object.assign(commands, {
  async 'keys list'(args: string[]) {
    const { values } = parseArgs({ args, options: { tenant: { type: 'string' } } })
    const tenant = tenantOf(values.tenant)
    await withConnection(async ({ database }) => {
      for (const { kid, createdAt, signing, due } of await describeKeys(database, tenant)) {
        console.log(`${(signing ? 'signing' : 'verify').padEnd(7)} ${kid} ${createdAt.toISOString()}${due ? '  to be replaced' : ''}`)
      }
    })
  },

  async 'keys rotate'(args: string[]) {
    const { values } = parseArgs({
      args,
      options: { retire: { type: 'boolean' }, 'all-tenants': { type: 'boolean' }, tenant: { type: 'string' } },
    })
    const all = values['all-tenants'] === true
    if (all && values.tenant) throw new Error('Pass --tenant HOST or --all-tenants, not both.')
    const tenant = all ? undefined : tenantOf(values.tenant)
    const retire = values.retire === true
    await withConnection(async ({ database }) => {
      const replaced = await replaceKeys(database, { tenant, retire })
      if (replaced.length === 0) {
        // Said as a failure: after a leak, a hostname mistyped must not pass for done.
        throw new Error(`${tenant ? `${tenant} has no` : 'No tenant has any'} keys in this database. Nothing was changed.`)
      }
      for (const site of [...new Set(replaced.map((key) => key.tenant))].sort()) {
        const kids = replaced.filter((key) => key.tenant === site).map((key) => key.kid)
        console.log(retire ? `${site}  gone: ${kids.join(', ')}` : site)
      }
      console.log(
        retire
          ? 'The running service makes a new one, and uses it, when somebody next signs in to each site. Signing in can fail for up to a minute, until the id service has it. Nobody is signed out.'
          : 'The running service makes the next one when somebody next signs in to each site, and uses it from a day later.'
      )
    })
  },

  async 'keys reseal'() {
    await withConnection(async ({ database }) => {
      let done = 0
      for (let batch = await resealKeys(database); batch > 0; batch = await resealKeys(database)) done += batch
      console.log(done ? `Sealed ${done} again.` : 'Nothing is sealed with the secret before.')
    })
  },
})

/** Which of some roles are no committee, on a site whose positions the id service keeps. Its documents aren't read here: a committee that only they have goes by its name. */
const notKeptHere = async (tx: Transaction, tenant: string, roles: readonly string[]): Promise<string[]> => {
  const [site] = await tx.select({ handedOverAt: positionSites.handedOverAt }).from(positionSites).where(eq(positionSites.tenant, tenant))
  if (!site?.handedOverAt) return []
  const here = await tx.select({ id: committees.id, name: committees.name }).from(committees).where(eq(committees.tenant, tenant))
  return roles.filter((role) => !committeeNamed(role) && !here.some((committee) => isSeatOn(role, committee)))
}

Object.assign(commands, {
  async 'members add'(args: string[]) {
    const { values } = parseArgs({
      args,
      options: {
        sub: { type: 'string' },
        email: { type: 'string' },
        name: { type: 'string' },
        status: { type: 'string', default: 'active' },
        role: { type: 'string', multiple: true, default: [] },
        tenant: { type: 'string' },
      },
    })
    const tenant = tenantOf(values.tenant)
    if (!values.sub || !values.email) throw new Error('Give the --sub the id service knows them by, and their --email.')
    if (values.status !== 'active' && values.status !== 'probationary') throw new Error('--status is active or probationary.')
    await withConnection(async ({ database }) => {
      const added = await database.transaction(async (tx) => {
        await oneAtATime(tx, tenant)
        await hold(tx, tenant, values.sub!)
        const positions = await notKeptHere(tx, tenant, values.role)
        if (positions.length > 0) throw new Error(`${positions.join(', ')}: positions are given in the id service, by whoever the organization's documents let. Leave ${positions.length === 1 ? 'it' : 'them'} out, and give ${positions.length === 1 ? 'it' : 'them'} there once they are a member.`)
        const [added] = await tx
          .insert(members)
          .values({
            tenant,
            sub: values.sub!,
            email: values.email!,
            name: values.name ?? null,
            status: values.status as 'active' | 'probationary',
            roles: values.role,
          })
          .onConflictDoNothing()
          .returning()
        if (!added) throw new Error(`${values.sub} is already a member.`)
        // They are asking no more.
        await tx.delete(applications).where(and(eq(applications.tenant, tenant), eq(applications.sub, added.sub)))
        await keepWithMember(tenant, added.sub, tx)
        await takeMembers(tx, tenant, added.sub)
        // What the id service has said of them since they were last here is newer than what was typed.
        await settle(tx, tenant, added.sub, {})
        return added
      })
      console.log(
        `Added ${added.email} to ${tenant}, ${added.status}${added.roles.length ? `, ${added.roles.join(', ')}` : ''}.`
      )
    })
  },
})

/** `24h`, `7d`, `30m`, or a date. */
const since = (value: string): Date => {
  const match = /^(\d+)([mhd])$/.exec(value)
  if (!match) return new Date(value)
  const unit = { m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2] as 'm' | 'h' | 'd']
  return new Date(Date.now() - Number(match[1]) * unit)
}

const main = async () => {
  loadEnv()
  const [group, command, ...rest] = process.argv.slice(2)
  const run = commands[`${group} ${command}`]
  if (!run) {
    console.error(USAGE)
    process.exit(group ? 1 : 0)
  }
  await run(rest)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  if (error instanceof Error && error.cause) console.error(error.cause)
  process.exit(1)
})
