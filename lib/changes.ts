import { sql } from 'drizzle-orm'
import type { Transaction } from './db.ts'
import { membershipChanges, type members } from './schema.ts'

type Standing = Pick<typeof members.$inferSelect, 'status' | 'roles'>
type Change = typeof membershipChanges.$inferInsert

/** Have what members are changed on a site by one at a time: whoever makes a change goes by what everybody is as it is made. */
export const oneAtATime = async (tx: Pick<Transaction, 'execute'>, tenant: string): Promise<void> => {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`members changes ${tenant}`}, 0))`)
}

/**
 * Keep that what a member is was changed, and through what: by whoever runs
 * this service, by the list that the organization was set up with, by a
 * meeting, by themselves, or by another member, who is then in `by`. Somebody
 * who is a member from then on had no role before; and `null` before is for one
 * whom a meeting made one, which is a change of its own. Nothing is kept where
 * nothing changed, unless `by` says when a hold ends. Each has its own moment,
 * so that of several at once it is known which came first. What it is kept by,
 * where it is.
 */
export const keepChange = async (
  tx: Pick<Transaction, 'insert'>,
  through: NonNullable<Change['through']>,
  { tenant, sub, status, roles }: Pick<typeof members.$inferSelect, 'tenant' | 'sub' | keyof Standing>,
  before: Standing | null = { status, roles: [] },
  by: Pick<Change, 'because' | 'changedBy' | 'meeting' | 'until' | 'changedAt'> = {}
): Promise<string | undefined> => {
  if (before?.status === status && by.until === undefined && JSON.stringify([...before.roles].sort()) === JSON.stringify([...roles].sort())) return undefined
  const [{ id }] = await tx
    .insert(membershipChanges)
    .values({ tenant, sub, statusBefore: before?.status ?? null, status, rolesBefore: before?.roles ?? [], roles, through, changedAt: sql`clock_timestamp()`, ...by })
    .returning({ id: membershipChanges.id })
  return id
}
